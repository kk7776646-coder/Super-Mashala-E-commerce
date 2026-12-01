from fastapi import APIRouter, HTTPException, Depends, status, Request, Header
from typing import List, Optional, Any, Dict
import time
import uuid
import re
import json

from ..database.session import get_db, db_wrapper
from ..core.config import settings
from ..core.security import (
    verify_supabase_token,
    normalize_phone_number,
    get_admin_allowlist_entry,
    _resolve_verified_admin_allowlist,
    supabase_sign_in_with_password,
    supabase_send_phone_otp,
    supabase_verify_phone_otp,
    supabase_refresh_session,
    supabase_get_user,
    supabase_update_user_password,
    get_current_user,
    get_optional_current_user,
    get_optional_admin,
    get_current_admin,
)
from ..schemas.all_schemas import (
    UserRegister,
    UserLogin,
    CustomerChangePassword,
    AdminLogin,
    AdminOtpSend,
    AdminOtpVerify,
    AdminOtpResetPassword,
    AdminRefreshSession,
    AdminChangePassword,
    GoogleAuthPayload,
    ProfileSyncPayload,
    ProductCreate,
    ProductUpdate,
    OrderCreatePayload,
    OrderUpdateStatus,
    PaymentVerifyPayload,
    InvoicePrintPayload
)

router = APIRouter()

# Server-side rate limiting state for admin SMS OTP requests & brute-force prevention
_OTP_SEND_COOLDOWN: Dict[str, float] = {}
_OTP_VERIFY_FAILURES: Dict[str, List[float]] = {}
_OTP_COOLDOWN_SECONDS = 60
_OTP_MAX_ATTEMPTS = 5
_OTP_ATTEMPT_WINDOW_SECONDS = 600

def row_to_dict(cursor, row):
    """Converts a SQLite Row or PostgreSQL tuple/dict to a standard python dict"""
    if row is None:
        return None
    if isinstance(row, dict):
        return row
    if hasattr(row, "keys"):
        return {k: row[k] for k in row.keys()}
    # Fallback to column descriptions
    if hasattr(cursor, "description") and cursor.description:
        cols = [col[0] for col in cursor.description]
        return dict(zip(cols, row))
    return dict(row)

# ----------------------------------------------------
# 1. AUTHENTICATION & PASSWORD MANAGEMENT ENDPOINTS
# ----------------------------------------------------
def _change_supabase_account_password(
    user_claims: Dict[str, Any],
    current_password: str,
    new_password: str,
) -> Dict[str, Any]:
    """Verify session ownership and update an account's password in Supabase Auth."""
    clean_curr = (current_password or "").strip()
    clean_new = (new_password or "").strip()
    if len(clean_new) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters long.")

    email = (user_claims.get("email") or "").lower().strip()
    verified_phone = (user_claims.get("verified_phone") or "").strip()
    access_token = (user_claims.get("access_token") or "").strip()
    if (not email and not verified_phone) or not access_token:
        raise HTTPException(status_code=401, detail="Valid authenticated session required.")

    full_user = supabase_get_user(access_token) or user_claims
    providers = full_user.get("providers") or []
    verified_phone = full_user.get("verified_phone") or verified_phone
    email = full_user.get("email") or email
    has_phone_pass = bool(verified_phone and "phone" in providers)
    has_email_pass = bool(email and "email" in providers)

    active_token = access_token
    refresh_token = ""
    expires_at = None

    if has_phone_pass or has_email_pass:
        if not clean_curr:
            raise HTTPException(status_code=400, detail="Please enter your current password.")
        if has_phone_pass and user_claims.get("role") == "admin":
            verified_session = supabase_sign_in_with_password(password=clean_curr, phone=verified_phone)
        elif has_email_pass:
            verified_session = supabase_sign_in_with_password(email=email, password=clean_curr)
        else:
            verified_session = supabase_sign_in_with_password(password=clean_curr, phone=verified_phone)
        active_token = verified_session["access_token"]
        refresh_token = verified_session.get("refresh_token", "")
        expires_at = verified_session.get("expires_at")

    supabase_update_user_password(active_token, clean_new)
    return {
        "success": True,
        "message": "Password updated successfully.",
        "accessToken": active_token,
        "refreshToken": refresh_token,
        "expiresAt": expires_at,
        "hasPassword": True,
    }


@router.post("/auth/register")
@router.post("/auth/login")
@router.post("/auth/google")
def legacy_local_auth_disabled():
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Legacy local authentication is retired. Please sign in with your store account.",
    )


@router.post("/auth/change-password")
def customer_change_password(
    payload: CustomerChangePassword,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Allow an authenticated customer to update only their own Supabase Auth password."""
    return _change_supabase_account_password(
        current_user,
        payload.currentPassword or "",
        payload.newPassword,
    )

def _upsert_customer_profile(
    cursor,
    placeholder: str,
    user_id: str,
    email: str = "",
    full_name: str = "Retail Partner",
    shop_name: str = "Retail Store",
    mobile_number: str = "",
    delivery_address: str = "",
    city: str = "Thane, Mumbai",
    area_locality: str = "Ulhasnagar-05",
    avatar_url: str = "",
):
    """Safely insert or update a customer profile keyed by Supabase user ID without duplicates."""
    clean_email = (email or "").strip().lower()
    clean_phone = (mobile_number or "").strip()

    cursor.execute(f"SELECT id, mobile_number FROM profiles WHERE id = {placeholder}", (user_id,))
    existing = row_to_dict(cursor, cursor.fetchone())

    if not existing and clean_email:
        cursor.execute(f"SELECT id, mobile_number FROM profiles WHERE LOWER(email) = {placeholder}", (clean_email,))
        existing = row_to_dict(cursor, cursor.fetchone())

    # Avoid unique constraint collision on mobile_number
    safe_phone = clean_phone or None
    if safe_phone:
        cursor.execute(f"SELECT id FROM profiles WHERE mobile_number = {placeholder}", (safe_phone,))
        phone_owner = cursor.fetchone()
        if phone_owner and (not existing or phone_owner[0] != existing["id"]):
            safe_phone = existing.get("mobile_number") if existing else None

    if existing:
        cursor.execute(
            f'''
            UPDATE profiles
            SET full_name = COALESCE(NULLIF({placeholder}, ''), full_name),
                shop_name = COALESCE(NULLIF({placeholder}, ''), shop_name),
                mobile_number = COALESCE({placeholder}, mobile_number),
                email = COALESCE(NULLIF({placeholder}, ''), email),
                delivery_address = COALESCE(NULLIF({placeholder}, ''), delivery_address),
                city = COALESCE(NULLIF({placeholder}, ''), city),
                area_locality = COALESCE(NULLIF({placeholder}, ''), area_locality),
                avatar_url = COALESCE(NULLIF({placeholder}, ''), avatar_url)
            WHERE id = {placeholder}
            ''',
            (
                full_name,
                shop_name,
                safe_phone,
                clean_email,
                delivery_address,
                city,
                area_locality,
                avatar_url,
                existing["id"],
            ),
        )
        return existing["id"]

    cursor.execute(
        f'''
        INSERT INTO profiles (
            id, full_name, shop_name, mobile_number, email,
            delivery_address, city, area_locality, avatar_url, role
        ) VALUES ({placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, 'customer')
        ''',
        (
            user_id,
            full_name or "Retail Partner",
            shop_name or "Retail Store",
            safe_phone,
            clean_email or None,
            delivery_address or "",
            city or "Thane, Mumbai",
            area_locality or "Ulhasnagar-05",
            avatar_url or "",
        ),
    )
    return user_id


def _hydrate_order(cursor, od: Dict[str, Any], placeholder: str) -> Dict[str, Any]:
    """Attach camelCase aliases, order_items, and invoice print count to an order row."""
    od["orderNumber"] = od.get("order_number") or od["id"]
    od["customerId"] = od.get("customer_id")
    od["customerName"] = od.get("customer_name")
    od["shopName"] = od.get("shop_name")
    od["contactNumber"] = od.get("contact_number")
    od["deliveryAddress"] = od.get("delivery_address")
    od["subtotal"] = float(od.get("subtotal") or od.get("subtotal_amount") or 0.0)
    od["deliveryFee"] = float(od.get("delivery_fee") or 0.0)
    od["totalAmount"] = float(od.get("total_amount") or 0.0)
    od["paymentMethod"] = od.get("payment_method")
    od["paymentStatus"] = od.get("payment_status")
    od["status"] = od.get("order_status") or od.get("status")
    od["transactionId"] = od.get("transaction_id")
    od["paymentVerifiedAt"] = od.get("payment_verified_at")
    if od.get("created_at") is not None:
        od["createdAt"] = str(od.get("created_at"))

    cursor.execute(f"SELECT * FROM order_items WHERE order_id = {placeholder}", (od["id"],))
    item_rows = [row_to_dict(cursor, i) for i in cursor.fetchall()]
    od["items"] = []
    for itmd in item_rows:
        od["items"].append({
            "id": itmd["id"],
            "productId": itmd["product_id"],
            "variantId": itmd.get("variant_id"),
            "name": itmd.get("product_name_snapshot") or itmd.get("product_name"),
            "price": float(itmd.get("packet_price_snapshot") or itmd.get("unit_price") or 0.0),
            "quantity": int(itmd.get("packet_quantity") or itmd.get("quantity") or 1),
            "piecesPerPacket": itmd.get("pieces_per_packet_snapshot"),
            "packetWeight": itmd.get("packet_weight_snapshot") or itmd.get("packet_weight"),
            "itemTotal": float(itmd.get("line_total") or itmd.get("item_total") or 0.0),
            "image": itmd.get("image_url"),
        })

    cursor.execute(f"SELECT print_count FROM invoices WHERE order_id = {placeholder}", (od["id"],))
    inv = cursor.fetchone()
    od["invoicePrintCount"] = inv[0] if inv else 1
    return od


@router.post("/auth/sync-profile")
def sync_customer_profile(
    payload: ProfileSyncPayload,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Sync authenticated Supabase user profile to database without creating duplicates."""
    cust_id = current_user.get("id") or current_user.get("sub")
    meta = current_user.get("user_metadata") or {}
    email = current_user.get("email") or ""
    full_name = payload.full_name or payload.fullName or meta.get("full_name") or meta.get("name") or (email.split("@")[0] if email else "Retail Partner")
    shop_name = payload.shop_name or payload.shopName or meta.get("shop_name") or f"{full_name.split(' ')[0]} Kirana"
    mobile = payload.mobile_number or payload.mobileNumber or current_user.get("phone") or meta.get("phone") or meta.get("mobile_number") or ""
    address = payload.delivery_address or payload.deliveryAddress or meta.get("delivery_address") or ""
    city = payload.city or meta.get("city") or "Thane, Mumbai"
    locality = payload.area_locality or payload.areaLocality or meta.get("area_locality") or "Ulhasnagar-05"
    avatar = payload.avatar_url or payload.avatarUrl or current_user.get("avatar_url") or ""

    placeholder = "%s" if db_wrapper.is_postgres else "?"
    with get_db() as conn:
        cursor = conn.cursor()
        _upsert_customer_profile(
            cursor,
            placeholder,
            user_id=cust_id,
            email=email,
            full_name=full_name,
            shop_name=shop_name,
            mobile_number=mobile,
            delivery_address=address,
            city=city,
            area_locality=locality,
            avatar_url=avatar,
        )

    return {
        "success": True,
        "user": {
            "id": cust_id,
            "email": email,
            "fullName": full_name,
            "shopName": shop_name,
            "mobileNumber": mobile,
            "deliveryAddress": address,
            "city": city,
            "areaLocality": locality,
            "role": "customer",
        },
    }


@router.post("/admin/auth/google")
def legacy_admin_google_disabled():
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Administrator Google login is disabled. Please sign in with your registered phone number and password.",
    )


@router.post("/admin/auth/login")
def admin_login(payload: AdminLogin):
    raw_phone = (payload.phone or payload.identifier or "").strip()
    password = (payload.password or "").strip()

    if not raw_phone:
        raise HTTPException(status_code=400, detail="Please enter your administrator phone number.")
    if "@" in raw_phone:
        raise HTTPException(status_code=400, detail="Please sign in using your registered phone number.")
    if not password:
        raise HTTPException(status_code=400, detail="Please enter your password.")

    norm = normalize_phone_number(raw_phone)
    if not norm:
        raise HTTPException(status_code=400, detail="Please enter a valid phone number with country code.")
    e164_phone, _ = norm

    allowlist_entry = get_admin_allowlist_entry(e164_phone)
    if not allowlist_entry:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: This phone number is not authorized for administrator access.",
        )

    auth_res = supabase_sign_in_with_password(password=password, phone=e164_phone)
    access_token = auth_res["access_token"]
    full_user = supabase_get_user(access_token) or {}
    providers = full_user.get("providers") or ["phone"]
    user_obj = auth_res.get("user") or {}

    return {
        "success": True,
        "sessionToken": access_token,
        "accessToken": access_token,
        "refreshToken": auth_res.get("refresh_token", ""),
        "expiresAt": auth_res.get("expires_at"),
        "admin": {
            "id": user_obj.get("id") or full_user.get("id"),
            "email": full_user.get("email") or allowlist_entry["email"],
            "phone": e164_phone,
            "name": allowlist_entry["name"] or "Md Anwar (Business Owner)",
            "role": "admin",
            "avatarUrl": full_user.get("avatar_url") or "",
            "providers": providers,
            "hasPassword": True,
        },
    }


@router.get("/admin/auth/session")
def get_admin_session(admin_user: Dict[str, Any] = Depends(get_current_admin)):
    """Verify active admin session server-side and return sanitized account capabilities."""
    full_user = supabase_get_user(admin_user["access_token"]) or admin_user
    providers = full_user.get("providers") or []
    has_password = ("phone" in providers) or ("email" in providers)
    return {
        "success": True,
        "admin": {
            "id": admin_user.get("id") or admin_user.get("sub"),
            "email": admin_user.get("email") or "",
            "phone": admin_user.get("phone") or settings.OWNER_PHONE,
            "name": admin_user.get("name") or "Md Anwar (Business Owner)",
            "role": "admin",
            "avatarUrl": full_user.get("avatar_url") or admin_user.get("avatar_url") or "",
            "providers": providers,
            "hasPassword": has_password,
        },
    }


@router.post("/admin/auth/refresh")
def admin_refresh_session(payload: AdminRefreshSession):
    """Refresh an admin Supabase access token after verifying allowlist status."""
    refresh_token = (payload.refreshToken or "").strip()
    if not refresh_token:
        raise HTTPException(status_code=400, detail="Refresh token is required.")

    refreshed = supabase_refresh_session(refresh_token)
    access_token = refreshed["access_token"]
    claims = verify_supabase_token(access_token)
    if not claims or (not claims.get("email") and not claims.get("verified_phone")):
        raise HTTPException(status_code=401, detail="Invalid refreshed session.")

    allowlist_entry = _resolve_verified_admin_allowlist(claims)
    if not allowlist_entry:
        raise HTTPException(status_code=403, detail="Access Denied: Administrator privileges revoked.")

    return {
        "success": True,
        "sessionToken": access_token,
        "accessToken": access_token,
        "refreshToken": refreshed.get("refresh_token", refresh_token),
        "expiresAt": refreshed.get("expires_at"),
    }


@router.post("/admin/auth/change-password")
def admin_change_password(
    payload: AdminChangePassword,
    admin_user: Dict[str, Any] = Depends(get_current_admin),
):
    """Allow an authenticated, allowlisted administrator to update their own Supabase password."""
    result = _change_supabase_account_password(
        admin_user,
        payload.currentPassword or "",
        payload.newPassword,
    )
    result["message"] = "Admin password updated successfully."
    return result


@router.post("/admin/auth/otp/send")
def admin_send_sms_otp(payload: AdminOtpSend):
    """Send a real 6-digit SMS OTP for authorized admin password reset without leaking phone registration."""
    norm = normalize_phone_number(payload.phone)
    if not norm:
        raise HTTPException(status_code=400, detail="Please enter a valid phone number with country code.")
    e164_phone, _ = norm

    now = time.time()
    last_sent = _OTP_SEND_COOLDOWN.get(e164_phone, 0.0)
    elapsed = now - last_sent
    if elapsed < _OTP_COOLDOWN_SECONDS:
        wait_secs = int(_OTP_COOLDOWN_SECONDS - elapsed) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {wait_secs} seconds before requesting another OTP.",
        )

    _OTP_SEND_COOLDOWN[e164_phone] = now

    allowlist_entry = get_admin_allowlist_entry(e164_phone)
    if allowlist_entry:
        supabase_send_phone_otp(e164_phone)

    return {
        "success": True,
        "cooldownSeconds": _OTP_COOLDOWN_SECONDS,
        "message": "If this phone number is authorized for administrator access, a 6-digit SMS verification code has been sent.",
    }


@router.post("/admin/auth/otp/verify")
def admin_verify_sms_otp(payload: AdminOtpVerify):
    """Verify a 6-digit SMS OTP via Supabase Auth and issue a short-lived admin recovery token."""
    norm = normalize_phone_number(payload.phone)
    clean_otp = re.sub(r"\D", "", (payload.otp or "").strip())
    if not norm:
        raise HTTPException(status_code=400, detail="Please enter a valid phone number.")
    if len(clean_otp) != 6:
        raise HTTPException(status_code=400, detail="Please enter a valid 6-digit OTP code.")

    e164_phone, _ = norm
    now = time.time()
    recent_failures = [t for t in _OTP_VERIFY_FAILURES.get(e164_phone, []) if now - t < _OTP_ATTEMPT_WINDOW_SECONDS]
    _OTP_VERIFY_FAILURES[e164_phone] = recent_failures
    if len(recent_failures) >= _OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed verification attempts. Please request a new OTP or try again later.",
        )

    allowlist_entry = get_admin_allowlist_entry(e164_phone)
    if not allowlist_entry:
        recent_failures.append(now)
        _OTP_VERIFY_FAILURES[e164_phone] = recent_failures
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, expired, or already-used OTP code.",
        )

    try:
        verified = supabase_verify_phone_otp(e164_phone, clean_otp)
    except HTTPException as exc:
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            recent_failures.append(now)
            _OTP_VERIFY_FAILURES[e164_phone] = recent_failures
        raise

    access_token = verified["access_token"]
    claims = verify_supabase_token(access_token)
    if not claims or not _resolve_verified_admin_allowlist(claims):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Account is not an authorized administrator.",
        )

    _OTP_VERIFY_FAILURES.pop(e164_phone, None)
    return {
        "success": True,
        "resetToken": access_token,
        "accessToken": access_token,
        "refreshToken": verified.get("refresh_token", ""),
        "expiresAt": verified.get("expires_at"),
        "message": "OTP verified. Please set your new administrator password.",
    }


@router.post("/admin/auth/otp/reset-password")
def admin_complete_otp_password_reset(
    payload: AdminOtpResetPassword,
    admin_user: Dict[str, Any] = Depends(get_current_admin),
):
    """Update the administrator's Supabase password using a verified SMS OTP recovery token."""
    clean_new = (payload.newPassword or "").strip()
    if len(clean_new) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters long.")

    supabase_update_user_password(admin_user["access_token"], clean_new)
    return {
        "success": True,
        "message": "Administrator password reset successfully. You can now sign in with your new password.",
    }


@router.post("/admin/auth/recover")
@router.post("/admin/auth/reset-password")
def legacy_admin_reset_disabled():
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Please reset your administrator password using SMS OTP verification.",
    )

# ----------------------------------------------------
# 2. CATEGORIES ENDPOINT
# ----------------------------------------------------
@router.get("/categories")
def get_categories():
    with get_db() as conn:
        cursor = conn.cursor()
        placeholder = "%s" if db_wrapper.is_postgres else "?"

        cursor.execute("SELECT * FROM categories WHERE is_active = 1 ORDER BY display_order ASC")
        rows = [row_to_dict(cursor, r) for r in cursor.fetchall()]

        cats = []
        for r in rows:
            cursor.execute(f"SELECT COUNT(*) FROM products WHERE category_id = {placeholder} AND is_active = 1", (r["id"],))
            cnt = cursor.fetchone()[0]
            cats.append({
                "id": r["id"],
                "name": r.get("category_name") or r.get("name"),
                "category_name": r.get("category_name") or r.get("name"),
                "slug": r["slug"],
                "description": r["description"],
                "image": r.get("image_path") or r.get("image_url"),
                "itemCount": f"{cnt} Products" if cnt > 0 else "Coming Soon"
            })
    return cats

# ----------------------------------------------------
# 3. PRODUCTS ENDPOINTS
# ----------------------------------------------------
@router.get("/products")
def get_products():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute('''
        SELECT p.*, c.category_name 
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        ORDER BY 
            CASE p.category_id 
                WHEN 'cat_masala_powder' THEN 1
                WHEN 'cat_whole_spices' THEN 2
                WHEN 'cat_premium_spices' THEN 3
                ELSE 4
            END, p.packet_price ASC
        ''')
        rows = [row_to_dict(cursor, r) for r in cursor.fetchall()]

        products = []
        for r in rows:
            p = {
                "id": r["id"],
                "name": r["product_name"],
                "product_name": r["product_name"],
                "slug": r["slug"],
                "categoryId": r["category_id"],
                "category_id": r["category_id"],
                "categoryName": r.get("category_name") or "Spices",
                "category_name": r.get("category_name") or "Spices",
                "description": r["description"],
                "shortDescription": r["description"],
                "packetPrice": float(r["packet_price"]),
                "price": float(r["packet_price"]),
                "sellingUnit": r.get("selling_unit") or "Packet",
                "packetSize": r.get("packet_size"),
                "piecesPerPacket": r.get("pieces_per_packet"),
                "packetWeight": r.get("packet_weight"),
                "image": r.get("image_path") or "/assets/icons/spice-icon.svg",
                "image_path": r.get("image_path") or "/assets/icons/spice-icon.svg",
                "stock": int(r.get("stock_quantity") or 0),
                "stock_quantity": int(r.get("stock_quantity") or 0),
                "isActive": bool(r.get("is_active", 1)),
                "is_active": r.get("is_active", 1)
            }
            products.append(p)
    return products

@router.post("/products")
def create_product(payload: ProductCreate, admin_user: Dict[str, Any] = Depends(get_current_admin)):
    name = payload.name.strip()
    cat_id = payload.categoryId or "cat_whole_spices"
    price = float(payload.packetPrice if payload.packetPrice is not None else (payload.price or 0.0))
    pieces = payload.piecesPerPacket
    pieces = int(pieces) if pieces not in (None, "", "null") else None
    weight = payload.packetWeight or None
    stock = int(payload.stock if payload.stock is not None else (payload.stock_quantity or 100))
    image = payload.image or payload.image_path or "/assets/icons/spice-icon.svg"
    desc = payload.description or ""
    unit = payload.sellingUnit or "Packet"
    raw_active = payload.isActive if payload.isActive is not None else payload.is_active
    is_active_val = 1 if (raw_active is None or bool(raw_active)) else 0

    if not name or price <= 0:
        raise HTTPException(status_code=400, detail="Valid product name and positive packet price required.")

    prod_id = f"p_{re.sub(r'[^a-z0-9]+', '_', name.lower()).strip('_')}_{int(time.time()) % 1000}"
    slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

    with get_db() as conn:
        cursor = conn.cursor()
        placeholder = "%s" if db_wrapper.is_postgres else "?"

        cursor.execute(f'''
        INSERT INTO products (
            id, product_name, slug, category_id, description,
            packet_price, selling_unit, packet_size, pieces_per_packet, packet_weight,
            image_path, stock_quantity, is_active
        ) VALUES ({placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder})
        ''', (prod_id, name, slug, cat_id, desc, price, unit, f"{pieces} Pcs" if pieces else "Packet", pieces, weight, image, stock, is_active_val))

    return {"success": True, "productId": prod_id, "message": "Product created successfully."}

@router.patch("/products")
@router.patch("/products/{prod_id}")
@router.put("/products")
@router.put("/products/{prod_id}")
def update_product(
    payload: ProductUpdate,
    prod_id: Optional[str] = None,
    admin_user: Dict[str, Any] = Depends(get_current_admin),
):
    target_id = payload.id or prod_id
    if not target_id:
        raise HTTPException(status_code=400, detail="Product ID required.")

    updates = []
    vals = []
    placeholder = "%s" if db_wrapper.is_postgres else "?"

    if payload.name is not None or payload.product_name is not None:
        updates.append(f"product_name = {placeholder}")
        vals.append(payload.name or payload.product_name)
    if payload.packetPrice is not None or payload.packet_price is not None or payload.price is not None:
        updates.append(f"packet_price = {placeholder}")
        val = payload.packetPrice if payload.packetPrice is not None else (payload.packet_price if payload.packet_price is not None else payload.price)
        vals.append(float(val))
    if payload.piecesPerPacket is not None or payload.pieces_per_packet is not None:
        raw_pieces = payload.piecesPerPacket if payload.piecesPerPacket is not None else payload.pieces_per_packet
        pcs_val = int(raw_pieces) if raw_pieces not in (None, "", "null") else None
        updates.append(f"pieces_per_packet = {placeholder}")
        vals.append(pcs_val)
    if payload.packetWeight is not None or payload.packet_weight is not None:
        updates.append(f"packet_weight = {placeholder}")
        vals.append(payload.packetWeight or payload.packet_weight)
    if payload.stock is not None or payload.stock_quantity is not None:
        updates.append(f"stock_quantity = {placeholder}")
        vals.append(int(payload.stock if payload.stock is not None else payload.stock_quantity))
    if payload.isActive is not None or payload.is_active is not None:
        raw_active = payload.isActive if payload.isActive is not None else payload.is_active
        updates.append(f"is_active = {placeholder}")
        vals.append(1 if raw_active else 0)
    if payload.image is not None or payload.image_path is not None:
        updates.append(f"image_path = {placeholder}")
        vals.append(payload.image or payload.image_path)
    if payload.categoryId is not None or payload.category_id is not None:
        updates.append(f"category_id = {placeholder}")
        vals.append(payload.categoryId or payload.category_id)
    if payload.description is not None:
        updates.append(f"description = {placeholder}")
        vals.append(payload.description)

    if updates:
        updates.append("updated_at = CURRENT_TIMESTAMP")
        vals.append(target_id)
        with get_db() as conn:
            cursor = conn.cursor()
            query = f"UPDATE products SET {', '.join(updates)} WHERE id = {placeholder}"
            cursor.execute(query, tuple(vals))

    return {"success": True, "message": "Product updated successfully."}

COMPLETED_ORDER_SQL = (
    "NOT (LOWER(COALESCE(payment_method, '')) = 'upi' "
    "AND UPPER(COALESCE(payment_status, 'PENDING')) IN ('PENDING', 'FAILED', 'INITIATED'))"
)


def _deduct_order_stock(cursor, order_id: str, placeholder: str) -> None:
    """Decrement product inventory for all items in an order once completed."""
    clamp_fn = "GREATEST" if db_wrapper.is_postgres else "MAX"
    cursor.execute(
        f"SELECT product_id, COALESCE(packet_quantity, quantity, 1) FROM order_items WHERE order_id = {placeholder}",
        (order_id,),
    )
    for pid, qty in cursor.fetchall():
        cursor.execute(
            f"UPDATE products SET stock_quantity = {clamp_fn}(0, stock_quantity - {placeholder}) WHERE id = {placeholder}",
            (int(qty or 1), pid),
        )


# ----------------------------------------------------
# 4. WHOLESALE ORDERS ENDPOINTS
# ----------------------------------------------------
@router.post("/orders")
def place_order(payload: OrderCreatePayload, current_user: Dict[str, Any] = Depends(get_current_user)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cannot place order with empty cart.")

    placeholder = "%s" if db_wrapper.is_postgres else "?"

    with get_db() as conn:
        cursor = conn.cursor()

        # Atomic stock verification
        for itm in payload.items:
            pid = itm.productId or itm.product_id
            qty = int(itm.quantity or itm.packet_quantity or 1)
            cursor.execute(f"SELECT product_name, stock_quantity FROM products WHERE id = {placeholder}", (pid,))
            row = cursor.fetchone()
            if row:
                pname, available_stock = row[0], row[1]
                if available_stock < qty:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Insufficient stock for {pname}. Available: {available_stock} packets, requested: {qty} packets."
                    )

        order_id = payload.id or f"SM-{time.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
        subtotal = sum(
            float(item.packetPrice if item.packetPrice is not None else (item.price or item.unit_price or 0.0)) * 
            int(item.quantity or item.packet_quantity or 1) 
            for item in payload.items
        )
        delivery_fee = 0.0 if subtotal >= 1000.0 else 50.0
        total_amount = subtotal + delivery_fee
        pay_method = payload.paymentMethod or payload.payment_method or "Cash on Delivery"
        pay_status = "PENDING"

        # Strictly derive customer identity from verified token (never trust unverified client input)
        cust_id = current_user.get("id") or current_user.get("sub") or "authenticated_user"
        user_meta = current_user.get("user_metadata") or {}
        cust_name = payload.customerName or payload.customer_name or user_meta.get("full_name") or user_meta.get("name") or current_user.get("full_name") or "Retail Partner"
        s_name = payload.shopName or payload.shop_name or user_meta.get("shop_name") or current_user.get("shop_name") or "Retail Store"
        phone = payload.contactNumber or payload.contact_number or current_user.get("phone") or user_meta.get("phone") or ""
        addr = payload.deliveryAddress or payload.delivery_address or user_meta.get("delivery_address") or current_user.get("delivery_address") or ""

        # Sync non-duplicated customer profile record in DB
        _upsert_customer_profile(
            cursor,
            placeholder,
            user_id=cust_id,
            email=current_user.get("email") or "",
            full_name=cust_name,
            shop_name=s_name,
            mobile_number=phone,
            delivery_address=addr,
            city=user_meta.get("city") or "Thane, Mumbai",
            area_locality=user_meta.get("area_locality") or "Ulhasnagar-05",
            avatar_url=current_user.get("avatar_url") or "",
        )

        cursor.execute(f'''
        INSERT INTO orders (
            id, order_number, customer_id, customer_name, shop_name,
            contact_number, delivery_address, subtotal, subtotal_amount, delivery_fee,
            total_amount, payment_method, payment_status, status, order_status, notes
        ) VALUES ({placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, 'Order Placed', 'Order Placed', {placeholder})
        ''', (
            order_id,
            order_id,
            cust_id,
            cust_name,
            s_name,
            phone,
            addr,
            subtotal,
            subtotal,
            delivery_fee,
            total_amount,
            pay_method,
            pay_status,
            payload.notes or ""
        ))

        # Insert items (deduct stock immediately only for non-UPI completed COD orders)
        is_upi_pending = pay_method.strip().lower() == "upi"
        for itm in payload.items:
            pid = itm.productId or itm.product_id
            qty = int(itm.quantity or itm.packet_quantity or 1)
            price = float(itm.packetPrice if itm.packetPrice is not None else (itm.price or itm.unit_price or 0.0))
            line_total = qty * price
            pieces = itm.piecesPerPacket if itm.piecesPerPacket is not None else itm.pieces_per_packet_snapshot
            weight = itm.packetWeight or itm.packet_weight
            pname = itm.name or itm.product_name or "Spice Packet"
            v_id = itm.variantId or itm.variant_id or f"{pid}-std"
            img = itm.image or itm.image_url or ""

            cursor.execute(f'''
            INSERT INTO order_items (
                id, order_id, product_id, variant_id, product_name, product_name_snapshot,
                unit_price, packet_price_snapshot, quantity, packet_quantity,
                pieces_per_packet_snapshot, packet_weight, packet_weight_snapshot,
                item_total, line_total, image_url
            ) VALUES ({placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder}, {placeholder})
            ''', (
                str(uuid.uuid4()),
                order_id,
                pid,
                v_id,
                pname,
                pname,
                price,
                price,
                qty,
                qty,
                pieces,
                str(weight or ""),
                str(weight or ""),
                line_total,
                line_total,
                img
            ))

        if not is_upi_pending:
            _deduct_order_stock(cursor, order_id, placeholder)

        # Initialize invoice record
        inv_id = f"INV-{order_id}"
        if not db_wrapper.is_postgres:
            cursor.execute("INSERT OR IGNORE INTO invoices VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)", (inv_id, order_id, inv_id))
        else:
            cursor.execute("INSERT INTO invoices (id, order_id, invoice_number, print_count, last_printed_at) VALUES (%s, %s, %s, 1, CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING", (inv_id, order_id, inv_id))

    return {
        "success": True,
        "orderId": order_id,
        "customerId": cust_id,
        "totalAmount": total_amount,
        "status": "Order Placed",
        "paymentStatus": "PENDING"
    }

@router.get("/orders")
def get_orders(
    customer_id: Optional[str] = None,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
    admin_user: Optional[Dict[str, Any]] = Depends(get_optional_admin),
):
    if not current_user and not admin_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to view orders."
        )

    with get_db() as conn:
        cursor = conn.cursor()
        placeholder = "%s" if db_wrapper.is_postgres else "?"

        if admin_user:
            if customer_id:
                cursor.execute(
                    f"SELECT * FROM orders WHERE customer_id = {placeholder} AND {COMPLETED_ORDER_SQL} ORDER BY created_at DESC",
                    (customer_id,),
                )
            else:
                cursor.execute(f"SELECT * FROM orders WHERE {COMPLETED_ORDER_SQL} ORDER BY created_at DESC")
        else:
            effective_cust_id = current_user.get("id") or current_user.get("sub")
            cursor.execute(
                f"SELECT * FROM orders WHERE customer_id = {placeholder} AND {COMPLETED_ORDER_SQL} ORDER BY created_at DESC",
                (effective_cust_id,),
            )

        rows = [row_to_dict(cursor, r) for r in cursor.fetchall()]
        orders = [_hydrate_order(cursor, od, placeholder) for od in rows]

    return orders

@router.get("/orders/{order_id}")
def get_order_by_id(
    order_id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
    admin_user: Optional[Dict[str, Any]] = Depends(get_optional_admin),
):
    if not current_user and not admin_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to view order details."
        )

    with get_db() as conn:
        cursor = conn.cursor()
        placeholder = "%s" if db_wrapper.is_postgres else "?"
        cursor.execute(f"SELECT * FROM orders WHERE id = {placeholder} OR order_number = {placeholder}", (order_id, order_id))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Order not found")
        od = row_to_dict(cursor, row)

        if not admin_user:
            auth_cust_id = current_user.get("id") or current_user.get("sub")
            if od.get("customer_id") != auth_cust_id:
                raise HTTPException(status_code=403, detail="Not authorized to view this order.")

        return _hydrate_order(cursor, od, placeholder)

@router.patch("/orders/{order_id}")
@router.put("/orders/{order_id}")
def update_order(
    order_id: str,
    payload: OrderUpdateStatus,
    admin_user: Dict[str, Any] = Depends(get_current_admin),
):
    updates = []
    vals = []
    placeholder = "%s" if db_wrapper.is_postgres else "?"

    if payload.status or payload.order_status:
        stat = payload.status or payload.order_status
        updates.append(f"order_status = {placeholder}")
        vals.append(stat)
        updates.append(f"status = {placeholder}")
        vals.append(stat)

    if payload.payment_status or payload.paymentStatus:
        pay = payload.payment_status or payload.paymentStatus
        updates.append(f"payment_status = {placeholder}")
        vals.append(pay)

    if updates:
        updates.append("updated_at = CURRENT_TIMESTAMP")
        vals.append(order_id)
        with get_db() as conn:
            cursor = conn.cursor()
            query = f"UPDATE orders SET {', '.join(updates)} WHERE id = {placeholder}"
            cursor.execute(query, tuple(vals))

    return {"success": True, "orderId": order_id}


def _delete_orders_cascade(cursor, placeholder: str, order_ids: List[str]) -> int:
    """Delete orders and their dependent payment, invoice, and line-item records safely."""
    if not order_ids:
        return 0
    for oid in order_ids:
        cursor.execute(f"DELETE FROM payments WHERE order_id = {placeholder}", (oid,))
        cursor.execute(f"DELETE FROM invoices WHERE order_id = {placeholder}", (oid,))
        cursor.execute(f"DELETE FROM order_items WHERE order_id = {placeholder}", (oid,))
        cursor.execute(f"DELETE FROM orders WHERE id = {placeholder}", (oid,))
    return len(order_ids)


@router.delete("/orders/{order_id}")
def delete_single_order(
    order_id: str,
    admin_user: Dict[str, Any] = Depends(get_current_admin),
):
    placeholder = "%s" if db_wrapper.is_postgres else "?"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(
            f"SELECT id FROM orders WHERE id = {placeholder} OR order_number = {placeholder}",
            (order_id, order_id),
        )
        rows = cursor.fetchall()
        target_ids = [r[0] for r in rows]
        if not target_ids:
            raise HTTPException(status_code=404, detail="Order not found.")
        _delete_orders_cascade(cursor, placeholder, target_ids)

    return {"success": True, "orderId": order_id, "message": "Order deleted successfully."}


@router.delete("/orders")
def clear_orders(
    scope: str = "all",
    admin_user: Dict[str, Any] = Depends(get_current_admin),
):
    clean_scope = (scope or "all").strip().lower()
    if clean_scope not in ("all", "cancelled"):
        raise HTTPException(status_code=400, detail="Invalid clear scope. Use 'all' or 'cancelled'.")

    placeholder = "%s" if db_wrapper.is_postgres else "?"
    with get_db() as conn:
        cursor = conn.cursor()
        if clean_scope == "cancelled":
            cursor.execute(
                "SELECT id FROM orders WHERE LOWER(COALESCE(order_status, status, '')) = 'cancelled'"
            )
        else:
            cursor.execute("SELECT id FROM orders")

        target_ids = [r[0] for r in cursor.fetchall()]
        deleted_count = _delete_orders_cascade(cursor, placeholder, target_ids)

    return {
        "success": True,
        "scope": clean_scope,
        "deletedCount": deleted_count,
        "message": f"Cleared {deleted_count} order(s).",
    }

# ----------------------------------------------------
# 5. REAL-TIME PAYMENT VERIFICATION & WEBHOOKS
# ----------------------------------------------------
@router.post("/payments/verify")
def verify_payment(
    payload: PaymentVerifyPayload,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
    admin_user: Optional[Dict[str, Any]] = Depends(get_optional_admin),
):
    if not current_user and not admin_user:
        raise HTTPException(status_code=401, detail="Authentication required to verify payment.")

    order_id = payload.orderId or payload.order_id
    raw_txn = str(payload.transactionId or payload.transaction_id or "").strip()

    if not order_id or not raw_txn:
        raise HTTPException(
            status_code=400,
            detail="Order ID and 12-digit UPI Transaction / UTR number are required."
        )

    clean_utr = re.sub(r'[\s-]', '', raw_txn)
    if not (clean_utr.isdigit() and len(clean_utr) == 12):
        raise HTTPException(
            status_code=400,
            detail="Invalid UPI Reference Number. A valid Bank UTR must be exactly 12 numeric digits from your UPI payment receipt (Google Pay, PhonePe, Paytm, BHIM)."
        )

    placeholder = "%s" if db_wrapper.is_postgres else "?"

    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute(f"SELECT * FROM orders WHERE id = {placeholder} OR order_number = {placeholder}", (order_id, order_id))
        ord_row = row_to_dict(cursor, cursor.fetchone())
        if not ord_row:
            raise HTTPException(status_code=404, detail=f"Order {order_id} does not exist.")

        if not admin_user:
            auth_cust_id = current_user.get("id") or current_user.get("sub")
            if ord_row.get("customer_id") != auth_cust_id:
                raise HTTPException(status_code=403, detail="Not authorized to verify payment for this order.")

        real_order_id = ord_row["id"]
        total_amt = float(ord_row["total_amount"])

        # Idempotency: verify UTR not reused on a different order
        cursor.execute(f"SELECT order_id FROM payments WHERE transaction_id = {placeholder} AND order_id != {placeholder}", (clean_utr, real_order_id))
        dup_pay = cursor.fetchone()
        if not dup_pay:
            cursor.execute(f"SELECT id FROM orders WHERE transaction_id = {placeholder} AND id != {placeholder}", (clean_utr, real_order_id))
            dup_pay = cursor.fetchone()

        if dup_pay:
            raise HTTPException(
                status_code=409,
                detail=f"Duplicate Transaction ID: Bank UTR {clean_utr} has already been claimed for another order ({dup_pay[0]}). Reusing receipts is prohibited."
            )

        pay_id = f"pay_{uuid.uuid4().hex[:12]}"
        if not db_wrapper.is_postgres:
            cursor.execute('''
            INSERT INTO payments (id, order_id, customer_id, amount, currency, payment_method, transaction_id, payment_status, provider_payload, verified_at)
            VALUES (?, ?, ?, ?, 'INR', 'UPI', ?, 'PAID', ?, CURRENT_TIMESTAMP)
            ON CONFLICT(transaction_id) DO UPDATE SET payment_status = 'PAID', verified_at = CURRENT_TIMESTAMP
            ''', (pay_id, real_order_id, ord_row.get("customer_id"), total_amt, clean_utr, json.dumps(payload.dict())))
        else:
            cursor.execute('''
            INSERT INTO payments (id, order_id, customer_id, amount, currency, payment_method, transaction_id, payment_status, provider_payload, verified_at)
            VALUES (%s, %s, %s, %s, 'INR', 'UPI', %s, 'PAID', %s, CURRENT_TIMESTAMP)
            ON CONFLICT(transaction_id) DO UPDATE SET payment_status = 'PAID', verified_at = CURRENT_TIMESTAMP
            ''', (pay_id, real_order_id, ord_row.get("customer_id"), total_amt, clean_utr, json.dumps(payload.dict())))

        was_paid = (ord_row.get("payment_status") or "").upper() in ("PAID", "COMPLETED")
        cursor.execute(f'''
        UPDATE orders
        SET payment_status = 'PAID',
            order_status = 'Confirmed',
            status = 'Confirmed',
            transaction_id = {placeholder},
            payment_verified_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = {placeholder}
        ''', (clean_utr, real_order_id))

        if not was_paid and (ord_row.get("payment_method") or "").strip().lower() == "upi":
            _deduct_order_stock(cursor, real_order_id, placeholder)

    return {
        "success": True,
        "status": "PAID",
        "paymentStatus": "PAID",
        "orderStatus": "Confirmed",
        "orderId": real_order_id,
        "transactionId": clean_utr,
        "amount": total_amt,
        "message": "Payment verified successfully."
    }

@router.get("/payments/status/{order_id}")
def get_payment_status(
    order_id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
    admin_user: Optional[Dict[str, Any]] = Depends(get_optional_admin),
):
    if not current_user and not admin_user:
        raise HTTPException(status_code=401, detail="Authentication required to check payment status.")

    placeholder = "%s" if db_wrapper.is_postgres else "?"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(f"SELECT id, order_number, customer_id, total_amount, payment_method, payment_status, order_status, transaction_id, payment_verified_at FROM orders WHERE id = {placeholder} OR order_number = {placeholder}", (order_id, order_id))
        row = row_to_dict(cursor, cursor.fetchone())

    if not row:
        raise HTTPException(status_code=404, detail="Order not found.")

    if not admin_user:
        auth_cust_id = current_user.get("id") or current_user.get("sub")
        if row.get("customer_id") != auth_cust_id:
            raise HTTPException(status_code=403, detail="Not authorized to check payment status for this order.")

    return {
        "success": True,
        "orderId": row["id"],
        "totalAmount": float(row["total_amount"]),
        "paymentMethod": row["payment_method"],
        "paymentStatus": (row.get("payment_status") or "PENDING").upper(),
        "orderStatus": row.get("order_status") or "Order Placed",
        "transactionId": row.get("transaction_id"),
        "verifiedAt": str(row.get("payment_verified_at") or "")
    }

@router.post("/payments/webhook")
async def payment_webhook(request: Request):
    data = await request.json()
    payload = data.get("payload", data)
    order_id = payload.get("orderId") or payload.get("order_id")
    txn_id = payload.get("transactionId") or payload.get("txn_id") or payload.get("payment_id")
    stat = payload.get("status", "PAID").upper()

    if not order_id:
        raise HTTPException(status_code=400, detail="Missing order ID in webhook payload.")

    placeholder = "%s" if db_wrapper.is_postgres else "?"
    target_status = "PAID" if stat in ("PAID", "CAPTURED", "SUCCESS") else "FAILED"
    order_stat = "Confirmed" if target_status == "PAID" else "Payment Pending"

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(f"SELECT payment_status, payment_method FROM orders WHERE id = {placeholder}", (order_id,))
        existing_row = row_to_dict(cursor, cursor.fetchone())
        was_paid = bool(existing_row and (existing_row.get("payment_status") or "").upper() in ("PAID", "COMPLETED"))
        is_upi = bool(existing_row and (existing_row.get("payment_method") or "").strip().lower() == "upi")

        cursor.execute(f"UPDATE orders SET payment_status = {placeholder}, order_status = {placeholder}, transaction_id = COALESCE({placeholder}, transaction_id), payment_verified_at = CURRENT_TIMESTAMP WHERE id = {placeholder}", (target_status, order_stat, txn_id, order_id))

        if target_status == "PAID" and is_upi and not was_paid:
            _deduct_order_stock(cursor, order_id, placeholder)

        if txn_id:
            pay_id = f"pay_wh_{uuid.uuid4().hex[:10]}"
            if not db_wrapper.is_postgres:
                cursor.execute('''
                INSERT INTO payments (id, order_id, amount, payment_method, transaction_id, payment_status, provider_payload, verified_at)
                VALUES (?, ?, (SELECT total_amount FROM orders WHERE id = ?), 'Gateway Webhook', ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(transaction_id) DO UPDATE SET payment_status = ?
                ''', (pay_id, order_id, order_id, txn_id, target_status, json.dumps(data), target_status))
            else:
                cursor.execute('''
                INSERT INTO payments (id, order_id, amount, payment_method, transaction_id, payment_status, provider_payload, verified_at)
                VALUES (%s, %s, (SELECT total_amount FROM orders WHERE id = %s), 'Gateway Webhook', %s, %s, %s, CURRENT_TIMESTAMP)
                ON CONFLICT(transaction_id) DO UPDATE SET payment_status = %s
                ''', (pay_id, order_id, order_id, txn_id, target_status, json.dumps(data), target_status))

    return {"success": True, "event": data.get("event", "payment.captured"), "status": target_status}

# ----------------------------------------------------
# 6. INVOICES ENDPOINT
# ----------------------------------------------------
@router.post("/invoices/record-print")
def record_invoice_print(payload: InvoicePrintPayload):
    order_id = payload.orderId
    placeholder = "%s" if db_wrapper.is_postgres else "?"

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(f"SELECT print_count FROM invoices WHERE order_id = {placeholder}", (order_id,))
        row = cursor.fetchone()
        if row:
            new_count = row[0] + 1
            cursor.execute(f"UPDATE invoices SET print_count = {placeholder}, last_printed_at = CURRENT_TIMESTAMP WHERE order_id = {placeholder}", (new_count, order_id))
        else:
            new_count = 1
            inv_id = f"INV-{order_id}"
            cursor.execute(f"INSERT INTO invoices (id, order_id, invoice_number, print_count, last_printed_at) VALUES ({placeholder}, {placeholder}, {placeholder}, 1, CURRENT_TIMESTAMP)", (inv_id, order_id, inv_id))

    return {"success": True, "printCount": new_count, "isDuplicate": new_count > 1}

# ----------------------------------------------------
# 7. ADMIN METRICS
# ----------------------------------------------------
@router.get("/admin/metrics")
def get_admin_metrics(admin_user: Dict[str, Any] = Depends(get_current_admin)):
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(f"SELECT COUNT(*) FROM orders WHERE {COMPLETED_ORDER_SQL}")
        total_orders = cursor.fetchone()[0]

        cursor.execute(f"SELECT COUNT(*) FROM orders WHERE {COMPLETED_ORDER_SQL} AND order_status NOT IN ('Delivered', 'Cancelled')")
        pending_orders = cursor.fetchone()[0]

        cursor.execute(f"SELECT COUNT(*) FROM orders WHERE {COMPLETED_ORDER_SQL} AND order_status = 'Delivered'")
        delivered_orders = cursor.fetchone()[0]

        cursor.execute("SELECT SUM(total_amount) FROM orders WHERE payment_status IN ('Completed', 'Paid', 'PAID')")
        total_revenue = cursor.fetchone()[0] or 0.0

        cursor.execute(f"SELECT COUNT(DISTINCT customer_id) FROM orders WHERE {COMPLETED_ORDER_SQL}")
        total_customers = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) FROM products WHERE stock_quantity <= 15")
        low_stock_count = cursor.fetchone()[0]

    return {
        "totalOrders": total_orders,
        "pendingOrders": pending_orders,
        "deliveredOrders": delivered_orders,
        "totalRevenue": float(total_revenue),
        "totalCustomers": total_customers,
        "lowStockCount": low_stock_count,
        "outstandingUdhaar": 0.0
    }
