import base64
import hashlib
import hmac
import json
import os
import re
import time
from typing import Optional, Any, Dict, Tuple
from fastapi import Depends, HTTPException, status, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError, ExpiredSignatureError
import httpx

from .config import settings

security_bearer = HTTPBearer(auto_error=False)

# In-memory JWKS cache for Supabase ES256/RS256 verification
_JWKS_CACHE: Dict[str, Any] = {
    "keys": None,
    "fetched_at": 0.0,
}
_JWKS_TTL_SECONDS = 3600
_PBKDF2_ITERATIONS = 200_000


def hash_password(plain_password: str) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random 16-byte salt."""
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt, _PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${_PBKDF2_ITERATIONS}${salt.hex()}${dk.hex()}"


def verify_password_hash(plain_password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash using constant-time compare."""
    if not plain_password or not stored_hash or not isinstance(stored_hash, str):
        return False
    parts = stored_hash.split("$")
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        return False
    try:
        iterations = int(parts[1])
        salt = bytes.fromhex(parts[2])
        expected_dk = bytes.fromhex(parts[3])
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(dk, expected_dk)


def _password_version_tag(stored_hash: str) -> str:
    if not stored_hash:
        return ""
    return hashlib.sha256(stored_hash.encode("utf-8")).hexdigest()[:12]


def create_admin_session_token(
    email: str,
    phone: str,
    password_hash: str,
    ttl_seconds: int = 60 * 60 * 24 * 7,
) -> str:
    """Create an HMAC-SHA256 signed admin session token bound to the current password hash."""
    exp = int(time.time()) + ttl_seconds
    payload_dict = {
        "email": (email or "").lower().strip(),
        "phone": (phone or "").strip(),
        "role": "admin",
        "pwv": _password_version_tag(password_hash),
        "exp": exp,
    }
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload_dict).encode("utf-8")).decode("utf-8").rstrip("=")
    sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"adm.{payload_b64}.{sig}"


def verify_admin_session_token(token: Optional[str]) -> Optional[Dict[str, Any]]:
    """Verify an HMAC-signed admin session token and validate allowlist + password version."""
    clean = _strip_bearer(token)
    parts = clean.split(".")
    if len(parts) != 3 or parts[0] != "adm":
        return None

    payload_b64, sig = parts[1], parts[2]
    expected_sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return None

    try:
        rem = len(payload_b64) % 4
        padded = payload_b64 + ("=" * (4 - rem) if rem else "")
        data = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        if data.get("role") != "admin":
            return None
    except Exception:
        return None

    identifier = (data.get("phone") or data.get("email") or "").strip()
    allowlist_entry = get_admin_allowlist_entry(identifier, include_hash=True)
    if not allowlist_entry:
        return None

    current_pwv = _password_version_tag(allowlist_entry.get("password_hash") or "")
    if not current_pwv or not hmac.compare_digest(data.get("pwv", ""), current_pwv):
        return None

    return {
        "id": allowlist_entry["email"],
        "sub": allowlist_entry["email"],
        "email": allowlist_entry["email"],
        "phone": allowlist_entry["phone"] or settings.OWNER_PHONE,
        "name": allowlist_entry["name"],
        "role": "admin",
        "access_token": clean,
    }


def _get_supabase_jwks(force_refresh: bool = False) -> Optional[Dict[str, Any]]:
    """Fetch and cache Supabase JWKS public keys for ES256/RS256 token verification."""
    now = time.time()
    if not force_refresh and _JWKS_CACHE["keys"] and (now - _JWKS_CACHE["fetched_at"] < _JWKS_TTL_SECONDS):
        return _JWKS_CACHE["keys"]

    supabase_url = settings.effective_supabase_url
    if not supabase_url:
        return None

    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(f"{supabase_url}/auth/v1/.well-known/jwks.json")
            if resp.status_code == 200:
                jwks = resp.json()
                if isinstance(jwks, dict) and jwks.get("keys"):
                    _JWKS_CACHE["keys"] = jwks
                    _JWKS_CACHE["fetched_at"] = now
                    return jwks
    except Exception:
        pass
    return _JWKS_CACHE["keys"]


def _format_user_claims(payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Normalize claims from a verified Supabase JWT or /auth/v1/user response."""
    user_id = payload.get("sub") or payload.get("id")
    if not user_id:
        return None
    meta = payload.get("user_metadata") or {}
    app_meta = payload.get("app_metadata") or {}
    identities = payload.get("identities") or []
    providers = list(app_meta.get("providers") or [])
    if not providers and identities:
        providers = [i.get("provider") for i in identities if isinstance(i, dict) and i.get("provider")]
    if not providers and app_meta.get("provider"):
        providers = [app_meta["provider"]]

    verified_phone_raw = (payload.get("phone") or "").strip()
    normalized_verified = normalize_phone_number(verified_phone_raw) if verified_phone_raw else None

    return {
        "id": user_id,
        "sub": user_id,
        "email": (payload.get("email") or "").lower().strip(),
        "verified_phone": normalized_verified[0] if normalized_verified else "",
        "phone": verified_phone_raw or meta.get("phone") or meta.get("mobile_number") or "",
        "role": payload.get("role", "authenticated"),
        "app_metadata": app_meta,
        "providers": providers,
        "identities": identities,
        "user_metadata": meta,
        "full_name": meta.get("full_name") or meta.get("name") or "",
        "shop_name": meta.get("shop_name", ""),
        "delivery_address": meta.get("delivery_address", ""),
        "city": meta.get("city", ""),
        "area_locality": meta.get("area_locality", ""),
        "avatar_url": meta.get("avatar_url") or meta.get("picture") or "",
    }


def normalize_phone_number(raw_phone: Optional[str], default_country: str = "+91") -> Optional[Tuple[str, str]]:
    """
    Normalize a phone number to E.164 format (defaulting 10-digit Indian numbers to +91).
    Returns (e164_phone, national_digits) or None when invalid.
    """
    if not raw_phone or not isinstance(raw_phone, str):
        return None
    stripped = re.sub(r"[\s\-().]", "", raw_phone.strip())
    if not stripped:
        return None

    has_plus = stripped.startswith("+")
    digits = re.sub(r"\D", "", stripped)
    if not digits:
        return None

    # Handle leading local trunk zero (e.g., 09527898176 -> 9527898176)
    if not has_plus and len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]

    if len(digits) == 10 and not has_plus:
        return (f"{default_country}{digits}", digits)

    if not has_plus and len(digits) == 12 and digits.startswith("91"):
        return (f"+{digits}", digits[2:])

    if has_plus and 8 <= len(digits) <= 15:
        national = digits[2:] if (len(digits) == 12 and digits.startswith("91")) else digits
        return (f"+{digits}", national)

    # Supabase often stores E.164 phone claims without '+' (e.g. '919527898176')
    if not has_plus and 11 <= len(digits) <= 15:
        national = digits[-10:] if len(digits) >= 10 else digits
        return (f"+{digits}", national)

    return None


def _strip_bearer(token: Optional[str]) -> str:
    if not token or not isinstance(token, str):
        return ""
    clean = token.strip()
    if clean.lower().startswith("bearer "):
        clean = clean[7:].strip()
    return clean


def _supabase_auth_headers(bearer_token: Optional[str] = None) -> Dict[str, str]:
    api_key = settings.SUPABASE_ANON_KEY or settings.effective_service_role_key
    headers = {
        "Content-Type": "application/json",
    }
    if api_key:
        headers["apikey"] = api_key
    if bearer_token:
        headers["Authorization"] = f"Bearer {_strip_bearer(bearer_token)}"
    elif api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    return headers


def _extract_supabase_error(resp: httpx.Response, fallback: str) -> str:
    try:
        data = resp.json()
        if isinstance(data, dict):
            return data.get("msg") or data.get("error_description") or data.get("message") or fallback
    except Exception:
        pass
    return fallback


def _supabase_auth_request(
    method: str,
    path: str,
    payload: Optional[Dict[str, Any]] = None,
    bearer_token: Optional[str] = None,
    params: Optional[Dict[str, str]] = None,
) -> httpx.Response:
    """Execute a request against the configured Supabase GoTrue Auth API."""
    supabase_url = settings.effective_supabase_url
    api_key = settings.SUPABASE_ANON_KEY or settings.effective_service_role_key
    if not supabase_url or not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service is not configured on this server.",
        )
    try:
        with httpx.Client(timeout=8.0) as client:
            return client.request(
                method,
                f"{supabase_url}/auth/v1{path}",
                headers=_supabase_auth_headers(bearer_token),
                json=payload,
                params=params,
            )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach authentication service. Please try again.",
        )


def supabase_sign_in_with_password(
    email: str = "",
    password: str = "",
    *,
    phone: str = "",
) -> Dict[str, Any]:
    """Authenticate an email or E.164 phone + password user against Supabase Auth."""
    body: Dict[str, Any] = {"password": password}
    if phone:
        norm = normalize_phone_number(phone)
        if not norm:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please enter a valid phone number with country code.",
            )
        body["phone"] = norm[0]
    else:
        body["email"] = (email or "").lower().strip()

    resp = _supabase_auth_request(
        "POST",
        "/token",
        payload=body,
        params={"grant_type": "password"},
    )
    if resp.status_code != 200:
        err_code = ""
        err_msg = ""
        try:
            err_json = resp.json()
            err_code = (err_json.get("error_code") or "").lower()
            err_msg = (err_json.get("msg") or err_json.get("error_description") or "").lower()
        except Exception:
            pass

        if "phone_provider_disabled" in err_code or "phone logins are disabled" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Phone sign-in is not enabled yet on the authentication provider. Enable Phone Auth in Supabase Dashboard.",
            )
        if "phone_not_confirmed" in err_code or "not confirmed" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your phone number is not verified. Use Forgot Password to verify via SMS OTP.",
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid phone number or password." if phone else "Invalid email or password.",
        )

    data = resp.json()
    if not isinstance(data, dict) or not data.get("access_token"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication response.",
        )
    return data


def supabase_send_phone_otp(phone: str) -> None:
    """Send an SMS OTP via Supabase Auth for an existing verified phone user (never creates duplicates)."""
    norm = normalize_phone_number(phone)
    if not norm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid phone number.",
        )

    resp = _supabase_auth_request(
        "POST",
        "/otp",
        payload={"phone": norm[0], "create_user": False},
    )
    if resp.status_code not in (200, 204):
        err_code = ""
        err_msg = ""
        try:
            err_json = resp.json()
            err_code = (err_json.get("error_code") or "").lower()
            err_msg = (err_json.get("msg") or err_json.get("error_description") or "").lower()
        except Exception:
            pass

        if "otp_disabled" in err_code or "phone_provider_disabled" in err_code or "sms" in err_msg or "twilio" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="SMS OTP service is not enabled yet. Configure Phone Auth and an SMS provider in Supabase Dashboard.",
            )
        if resp.status_code == 429 or "rate_limit" in err_code or "over_sms" in err_code:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many OTP requests. Please wait a minute before trying again.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not send SMS OTP. Ensure your phone number is registered cleanly.",
        )


def supabase_verify_phone_otp(phone: str, otp_code: str) -> Dict[str, Any]:
    """Verify a 6-digit SMS OTP via Supabase Auth and return the short-lived recovery session."""
    norm = normalize_phone_number(phone)
    clean_otp = re.sub(r"\D", "", (otp_code or "").strip())
    if not norm:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a valid phone number.")
    if len(clean_otp) != 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter the 6-digit SMS OTP code.")

    resp = _supabase_auth_request(
        "POST",
        "/verify",
        payload={
            "phone": norm[0],
            "token": clean_otp,
            "type": "sms",
        },
    )
    if resp.status_code != 200:
        err_code = ""
        err_msg = ""
        try:
            err_json = resp.json()
            err_code = (err_json.get("error_code") or "").lower()
            err_msg = (err_json.get("msg") or err_json.get("error_description") or "").lower()
        except Exception:
            pass

        if "phone_provider_disabled" in err_code:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="SMS OTP verification is not enabled yet in Supabase Phone Auth.",
            )
        if "expired" in err_code or "expired" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="OTP has expired or was already used. Please request a new OTP.",
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, expired, or already-used OTP code.",
        )

    data = resp.json()
    if not isinstance(data, dict) or not data.get("access_token"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid OTP verification response.",
        )
    return data


def supabase_refresh_session(refresh_token: str) -> Dict[str, Any]:
    """Exchange a Supabase refresh token for a fresh access/refresh token pair."""
    resp = _supabase_auth_request(
        "POST",
        "/token",
        payload={"refresh_token": refresh_token.strip()},
        params={"grant_type": "refresh_token"},
    )
    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )
    return resp.json()


def supabase_get_user(access_token: str) -> Optional[Dict[str, Any]]:
    """Fetch full verified user record (including providers & identities) from Supabase Auth."""
    supabase_url = settings.effective_supabase_url
    api_key = settings.SUPABASE_ANON_KEY or settings.effective_service_role_key
    clean = _strip_bearer(access_token)
    if not supabase_url or not api_key or not clean:
        return None
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(
                f"{supabase_url}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {clean}",
                    "apikey": api_key,
                },
            )
            if resp.status_code == 200:
                return _format_user_claims(resp.json())
    except Exception:
        pass
    return None


def supabase_update_user_password(access_token: str, new_password: str) -> Dict[str, Any]:
    """Update the authenticated user's password in Supabase Auth."""
    resp = _supabase_auth_request(
        "PUT",
        "/user",
        payload={"password": new_password},
        bearer_token=access_token,
    )
    if resp.status_code != 200:
        err_msg = _extract_supabase_error(resp, "Could not update password.")
        http_code = status.HTTP_401_UNAUTHORIZED if resp.status_code == 401 else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=http_code, detail=err_msg)
    return resp.json()


def supabase_send_password_recovery(email: str, redirect_to: str = "") -> None:
    """Trigger a Supabase Auth password reset email link."""
    params = {"redirect_to": redirect_to} if redirect_to else None
    resp = _supabase_auth_request(
        "POST",
        "/recover",
        payload={"email": email.lower().strip()},
        params=params,
    )
    if resp.status_code not in (200, 204):
        err_msg = _extract_supabase_error(resp, "Unable to send password reset email.")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err_msg)


def verify_supabase_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Verify a Supabase Auth JWT access token.
    1. Attempts asymmetric JWKS verification (ES256 / RS256).
    2. Attempts symmetric HS256 verification if JWT_SECRET_KEY is configured.
    3. Falls back to validating via Supabase Auth endpoint /auth/v1/user.
    """
    clean_token = _strip_bearer(token)
    if not clean_token or clean_token.startswith("adm."):
        return None

    try:
        header = jwt.get_unverified_header(clean_token)
        alg = header.get("alg", "")
    except Exception:
        alg = ""

    if alg in ("ES256", "RS256", "EdDSA") or not settings.JWT_SECRET_KEY:
        jwks = _get_supabase_jwks()
        if jwks:
            try:
                payload = jwt.decode(
                    clean_token,
                    jwks,
                    algorithms=["ES256", "RS256"],
                    options={"verify_aud": False},
                )
                formatted = _format_user_claims(payload)
                if formatted:
                    return formatted
            except ExpiredSignatureError:
                return None
            except JWTError:
                # Refresh JWKS once on key rotation mismatch
                refreshed_jwks = _get_supabase_jwks(force_refresh=True)
                if refreshed_jwks and refreshed_jwks != jwks:
                    try:
                        payload = jwt.decode(
                            clean_token,
                            refreshed_jwks,
                            algorithms=["ES256", "RS256"],
                            options={"verify_aud": False},
                        )
                        formatted = _format_user_claims(payload)
                        if formatted:
                            return formatted
                    except ExpiredSignatureError:
                        return None
                    except Exception:
                        pass
            except Exception:
                pass

    if settings.JWT_SECRET_KEY:
        try:
            payload = jwt.decode(
                clean_token,
                settings.JWT_SECRET_KEY,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            formatted = _format_user_claims(payload)
            if formatted:
                return formatted
        except ExpiredSignatureError:
            return None
        except Exception:
            pass

    return supabase_get_user(clean_token)


def get_admin_allowlist_entry(identifier: str, include_hash: bool = False) -> Optional[Dict[str, Any]]:
    """Verify server-side whether an email or normalized phone belongs to an authorized admin."""
    clean = (identifier or "").strip().lower()
    if not clean:
        return None

    from ..database.session import get_db, db_wrapper

    placeholder = "%s" if db_wrapper.is_postgres else "?"
    with get_db() as conn:
        cursor = conn.cursor()
        if "@" in clean:
            cursor.execute(
                f"SELECT email, phone, name, COALESCE(password_hash, '') AS password_hash FROM admin_allowlist "
                f"WHERE LOWER(email) = {placeholder} "
                f"ORDER BY CASE WHEN LOWER(email) = 'mdanwar.mashala@gmail.com' THEN 0 ELSE 1 END",
                (clean,),
            )
        else:
            norm = normalize_phone_number(clean)
            if not norm:
                return None
            e164_phone, national_digits = norm
            no_plus = e164_phone.lstrip("+")
            cursor.execute(
                f"SELECT email, phone, name, COALESCE(password_hash, '') AS password_hash FROM admin_allowlist "
                f"WHERE REPLACE(COALESCE(phone, ''), '+', '') IN ({placeholder}, {placeholder}) "
                f"ORDER BY CASE WHEN LOWER(email) = 'mdanwar.mashala@gmail.com' THEN 0 ELSE 1 END",
                (no_plus, national_digits),
            )
        row = cursor.fetchone()
        if not row:
            return None
        if isinstance(row, dict):
            stored_phone = (row.get("phone") or "").strip()
            norm_stored = normalize_phone_number(stored_phone)
            res = {
                "email": (row.get("email") or "").lower().strip(),
                "phone": norm_stored[0] if norm_stored else stored_phone,
                "national_phone": norm_stored[1] if norm_stored else stored_phone,
                "name": row.get("name") or "Super Mashala Admin",
            }
            if include_hash:
                res["password_hash"] = (row.get("password_hash") or "").strip()
            return res

        stored_phone = (row[1] or "").strip()
        norm_stored = normalize_phone_number(stored_phone)
        res = {
            "email": (row[0] or "").lower().strip(),
            "phone": norm_stored[0] if norm_stored else stored_phone,
            "national_phone": norm_stored[1] if norm_stored else stored_phone,
            "name": row[2] or "Super Mashala Admin",
        }
        if include_hash:
            res["password_hash"] = (row[3] or "").strip()
        return res


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> Dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in before proceeding.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = verify_supabase_token(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user["access_token"] = _strip_bearer(credentials.credentials)
    return user


async def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> Optional[Dict[str, Any]]:
    if not credentials or not credentials.credentials:
        return None
    user = verify_supabase_token(credentials.credentials)
    if user:
        user["access_token"] = _strip_bearer(credentials.credentials)
    return user


async def get_optional_admin(
    x_admin_token: Optional[str] = Header(default=None, alias="X-Admin-Token"),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> Optional[Dict[str, Any]]:
    candidate = _strip_bearer(x_admin_token) or (
        _strip_bearer(credentials.credentials) if credentials and credentials.credentials else ""
    )
    if not candidate:
        return None
    return verify_admin_session_token(candidate)


async def get_current_admin(
    x_admin_token: Optional[str] = Header(default=None, alias="X-Admin-Token"),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> Dict[str, Any]:
    candidate = _strip_bearer(x_admin_token) or (
        _strip_bearer(credentials.credentials) if credentials and credentials.credentials else ""
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrator authentication required.",
        )

    admin_data = verify_admin_session_token(candidate)
    if admin_data:
        return admin_data

    # Distinguish a valid customer token from an invalid/expired admin token
    if verify_supabase_token(candidate):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Administrator privileges required.",
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired administrator session. Please sign in again.",
    )
