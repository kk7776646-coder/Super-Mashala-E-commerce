-- ============================================================================
-- SUPER MASHALA & DRY FRUITS — SAFE SUPABASE AUTH & RLS MIGRATION
-- Idempotent migration tailored to existing live tables:
--   1. public.admin     (existing table: id, auth_user_id, email, is_active, created_at)
--   2. public.profiles  (existing table: converts int8 id/phone -> uuid id & text phone safely)
-- Safe to run multiple times in Supabase Dashboard -> SQL Editor.
-- Does NOT drop populated tables or delete existing customer/admin records.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. HARDEN & ALIGN EXISTING public.admin TABLE
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    pk_name text;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'admin'
    ) THEN
        ALTER TABLE public.admin ADD COLUMN IF NOT EXISTS full_name TEXT;
        ALTER TABLE public.admin ALTER COLUMN id SET DEFAULT gen_random_uuid();
        ALTER TABLE public.admin ALTER COLUMN is_active SET DEFAULT TRUE;
        ALTER TABLE public.admin ALTER COLUMN created_at SET DEFAULT NOW();
        ALTER TABLE public.admin ALTER COLUMN auth_user_id DROP DEFAULT;

        -- Normalize composite PK (id, auth_user_id, email) -> single PK (id) + UNIQUE constraints
        SELECT conname INTO pk_name
        FROM pg_constraint
        WHERE conrelid = 'public.admin'::regclass AND contype = 'p';

        IF pk_name IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.admin DROP CONSTRAINT %I', pk_name);
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.admin'::regclass AND contype = 'p'
        ) THEN
            ALTER TABLE public.admin ADD CONSTRAINT admin_pkey PRIMARY KEY (id);
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.admin'::regclass AND conname = 'admin_auth_user_id_key'
        ) THEN
            ALTER TABLE public.admin ADD CONSTRAINT admin_auth_user_id_key UNIQUE (auth_user_id);
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.admin'::regclass AND conname = 'admin_email_key'
        ) THEN
            ALTER TABLE public.admin ADD CONSTRAINT admin_email_key UNIQUE (email);
        END IF;

        -- Sync any existing admin row UUIDs from auth.users BEFORE enforcing FK constraint
        UPDATE public.admin a
        SET auth_user_id = u.id
        FROM auth.users u
        WHERE LOWER(a.email) = LOWER(u.email)
          AND a.auth_user_id IS DISTINCT FROM u.id;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.admin'::regclass AND conname = 'admin_auth_user_id_fkey'
        ) THEN
            ALTER TABLE public.admin
                ADD CONSTRAINT admin_auth_user_id_fkey
                FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
        END IF;
    ELSE
        CREATE TABLE public.admin (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            auth_user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
            email TEXT UNIQUE NOT NULL,
            full_name TEXT,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_admin_auth_user_id ON public.admin (auth_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_email_lower ON public.admin (LOWER(email));

-- Link any existing auth.users rows for pre-authorized shop administrators without creating public signups
INSERT INTO public.admin (auth_user_id, email, full_name, is_active)
SELECT u.id, LOWER(u.email), COALESCE(u.raw_user_meta_data->>'full_name', 'Shop Administrator'), TRUE
FROM auth.users u
WHERE LOWER(u.email) IN ('mdanwar.mashala@gmail.com', 'supermashala.official@gmail.com')
ON CONFLICT (email) DO UPDATE SET
    auth_user_id = EXCLUDED.auth_user_id,
    is_active = public.admin.is_active;

-- Strict Admin RLS: No public or customer access; backend uses service_role only
ALTER TABLE public.admin ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'admin'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.admin', pol.policyname);
    END LOOP;
END $$;

REVOKE ALL ON TABLE public.admin FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin TO authenticated;
GRANT ALL ON TABLE public.admin TO service_role;

CREATE POLICY "Admins can view own active admin record"
    ON public.admin
    FOR SELECT
    TO authenticated
    USING (auth.uid() = auth_user_id AND is_active = TRUE);

-- ----------------------------------------------------------------------------
-- 2. ALIGN EXISTING public.profiles TABLE FOR SUPABASE AUTH UUIDs
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    id_type text;
    phone_type text;
    row_count bigint;
    pk_name text;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'profiles'
    ) THEN
        SELECT data_type INTO id_type
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'id';

        SELECT data_type INTO phone_type
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'phone';

        SELECT COUNT(*) INTO row_count FROM public.profiles;

        -- Drop composite PK if currently multi-column
        SELECT conname INTO pk_name
        FROM pg_constraint
        WHERE conrelid = 'public.profiles'::regclass AND contype = 'p';

        IF id_type IS DISTINCT FROM 'uuid' THEN
            IF row_count = 0 THEN
                IF pk_name IS NOT NULL THEN
                    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', pk_name);
                END IF;
                ALTER TABLE public.profiles DROP COLUMN id;
                ALTER TABLE public.profiles ADD COLUMN id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE;
                ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
            ELSE
                RAISE EXCEPTION 'public.profiles contains % existing rows with non-uuid id; migrate existing rows manually before altering id to uuid.', row_count;
            END IF;
        END IF;

        IF phone_type IS DISTINCT FROM 'text' AND phone_type IS DISTINCT FROM 'character varying' THEN
            ALTER TABLE public.profiles ALTER COLUMN phone TYPE TEXT USING phone::TEXT;
        END IF;

        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS business_name TEXT;
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address TEXT;
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'customer';
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
        ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_email_key'
        ) THEN
            ALTER TABLE public.profiles ADD CONSTRAINT profiles_email_key UNIQUE (email);
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_id_fkey'
        ) THEN
            ALTER TABLE public.profiles
                ADD CONSTRAINT profiles_id_fkey
                FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_role_customer_check'
        ) THEN
            ALTER TABLE public.profiles
                ADD CONSTRAINT profiles_role_customer_check CHECK (role = 'customer');
        END IF;
    ELSE
        CREATE TABLE public.profiles (
            id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
            full_name TEXT NOT NULL DEFAULT '',
            email TEXT UNIQUE,
            phone TEXT,
            business_name TEXT,
            address TEXT,
            avatar_url TEXT,
            role TEXT NOT NULL DEFAULT 'customer' CHECK (role = 'customer'),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles (LOWER(email));

-- Strict Customer Profile RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', pol.policyname);
    END LOOP;
END $$;

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

CREATE POLICY "Customers can read own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

CREATE POLICY "Customers can insert own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = id
        AND COALESCE(role, 'customer') = 'customer'
        AND NOT EXISTS (
            SELECT 1 FROM public.admin a WHERE a.auth_user_id = auth.uid()
        )
    );

CREATE POLICY "Customers can update own permitted profile fields"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND COALESCE(role, 'customer') = 'customer'
    );

-- Prevent role mutation and keep updated_at current
CREATE OR REPLACE FUNCTION public.enforce_profile_invariants()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        NEW.role := OLD.role;
        NEW.id := OLD.id;
    ELSE
        NEW.role := 'customer';
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_invariants ON public.profiles;
CREATE TRIGGER trg_profiles_invariants
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_profile_invariants();

-- Auto-create customer profile on Supabase signup/Google OAuth (NEVER for admins!)
CREATE OR REPLACE FUNCTION public.handle_new_customer_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
    resolved_name text;
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.admin
        WHERE auth_user_id = NEW.id OR LOWER(email) = LOWER(COALESCE(NEW.email, ''))
    ) THEN
        RETURN NEW;
    END IF;

    resolved_name := COALESCE(
        NULLIF(TRIM(meta->>'full_name'), ''),
        NULLIF(TRIM(meta->>'name'), ''),
        SPLIT_PART(COALESCE(NEW.email, 'customer'), '@', 1)
    );

    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        phone,
        business_name,
        address,
        avatar_url,
        role
    )
    VALUES (
        NEW.id,
        resolved_name,
        LOWER(NEW.email),
        NULLIF(TRIM(COALESCE(meta->>'phone', meta->>'mobile_number', NEW.phone, '')), ''),
        NULLIF(TRIM(COALESCE(meta->>'shop_name', meta->>'business_name', '')), ''),
        NULLIF(TRIM(COALESCE(meta->>'delivery_address', meta->>'address', '')), ''),
        NULLIF(TRIM(COALESCE(meta->>'avatar_url', meta->>'picture', '')), ''),
        'customer'
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
        email = COALESCE(EXCLUDED.email, public.profiles.email),
        avatar_url = COALESCE(NULLIF(public.profiles.avatar_url, ''), EXCLUDED.avatar_url),
        updated_at = NOW();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_customer_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_customer_profile
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_customer_user();

-- ----------------------------------------------------------------------------
-- 3. CASH ON DELIVERY (COD ONLY) DEFAULTS & CONSTRAINTS ON public.orders (IF PRESENT)
-- Preserves all historical customer orders & payment records.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'orders'
    ) THEN
        ALTER TABLE public.orders ALTER COLUMN payment_method SET DEFAULT 'COD';
        ALTER TABLE public.orders ALTER COLUMN payment_status SET DEFAULT 'pending';

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.orders'::regclass AND conname = 'orders_cod_only_check'
        ) THEN
            ALTER TABLE public.orders
                ADD CONSTRAINT orders_cod_only_check
                CHECK (LOWER(payment_method::text) IN ('cod', 'cash on delivery', 'cash')) NOT VALID;
        END IF;
    END IF;
END $$;
