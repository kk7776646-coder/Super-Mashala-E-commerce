import base64
import hashlib
import hmac
import json
import logging
import os
import re
import time
from typing import Optional, Any, Dict, Tuple
from fastapi import Depends, HTTPException, status, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError, ExpiredSignatureError
import httpx

from .config import settings

logger = logging.getLogger("super_mashala.security")

security_bearer = HTTPBearer(auto_error=False)

# In-memory JWKS cache for Supabase ES256/RS256 verification
_JWKS_CACHE: Dict[str, Any] = {
    "keys": None,
    "fetched_at": 0.0,
}
_JWKS_TTL_SECONDS = 3600
_REST_SCHEMA_CACHE: Dict[str, Any] = {"fetched_at": 0.0, "profiles_id_type": "unknown", "profiles_phone_type": "unknown"}
_REVOKED_TOKENS: Dict[str, float] = {}


def revoke_access_token(token: Optional[str], ttl_seconds: int = 3600 * 24) -> None:
    """Record a logged-out or rejected access token hash so it cannot be reused locally."""
    clean = _strip_bearer(token)
    if not clean:
        return
    now = time.time()
    for k in list(_REVOKED_TOKENS.keys()):
        if _REVOKED_TOKENS[k] < now:
            _REVOKED_TOKENS.pop(k, None)
    digest = hashlib.sha256(clean.encode("utf-8")).hexdigest()
    _REVOKED_TOKENS[digest] = now + ttl_seconds


def is_token_revoked(token: Optional[str]) -> bool:
    clean = _strip_bearer(token)
    if not clean:
        return False
    digest = hashlib.sha256(clean.encode("utf-8")).hexdigest()
    exp = _REVOKED_TOKENS.get(digest)
    if not exp:
        return False
    if exp < time.time():
        _REVOKED_TOKENS.pop(digest, None)
        return False
    return True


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


def supabase_send_email_otp(email: str) -> None:
    """Trigger a 6-digit email OTP via Supabase Auth without creating new users."""
    clean_email = (email or "").lower().strip()
    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address.",
        )

    resp = _supabase_auth_request(
        "POST",
        "/otp",
        payload={"email": clean_email, "create_user": False},
    )
    if resp.status_code not in (200, 204):
        err_code = ""
        err_msg = ""
        raw_err = ""
        try:
            err_json = resp.json()
            err_code = (err_json.get("error_code") or "").lower()
            err_msg = (err_json.get("msg") or err_json.get("error_description") or err_json.get("message") or "").strip()
            raw_err = json.dumps(err_json)
        except Exception:
            raw_err = (resp.text or "")[:300]

        logger.warning(
            "Supabase /auth/v1/otp failed: status=%s email=%s code=%s payload=%s",
            resp.status_code,
            clean_email,
            err_code or "unknown",
            raw_err,
        )
        err_msg_lower = err_msg.lower()

        if resp.status_code == 429 or "rate_limit" in err_code or "over_email" in err_code or "seconds" in err_msg_lower:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Email rate limit reached ({err_code or resp.status_code}): {err_msg or 'Please wait a few minutes or verify Custom SMTP settings.'}",
            )
        if "email_address_invalid" in err_code or "is invalid" in err_msg_lower:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unable to deliver OTP email ({err_code or resp.status_code}): {err_msg or 'Verify the email address or Custom SMTP settings.'}",
            )
        if "signups not allowed" in err_msg_lower or "user not found" in err_msg_lower or "otp_disabled" in err_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"OTP sign-in blocked ({err_code or resp.status_code}): {err_msg or 'This email does not have an enabled user account in Supabase Authentication.'}",
            )
        if "email_provider_disabled" in err_code:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Email OTP sign-in is disabled in Supabase Authentication settings.",
            )
        raise HTTPException(
            status_code=resp.status_code if 400 <= resp.status_code < 500 else status.HTTP_502_BAD_GATEWAY,
            detail=f"Supabase OTP send failed ({err_code or resp.status_code}): {err_msg or _extract_supabase_error(resp, 'Unable to send OTP verification email.')}",
        )


def supabase_verify_email_otp(email: str, otp_code: str) -> Dict[str, Any]:
    """Verify a 6-digit email OTP via Supabase Auth and return verified session payload."""
    clean_email = (email or "").lower().strip()
    clean_otp = re.sub(r"\D", "", (otp_code or "").strip())
    if not clean_email or "@" not in clean_email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a valid email address.")
    if len(clean_otp) != 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter the 6-digit numeric verification code.")

    resp = _supabase_auth_request(
        "POST",
        "/verify",
        payload={
            "email": clean_email,
            "token": clean_otp,
            "type": "email",
        },
    )
    if resp.status_code != 200:
        err_code = ""
        err_msg = ""
        raw_err = ""
        try:
            err_json = resp.json()
            err_code = (err_json.get("error_code") or "").lower()
            err_msg = (err_json.get("msg") or err_json.get("error_description") or err_json.get("message") or "").strip()
            raw_err = json.dumps(err_json)
        except Exception:
            raw_err = (resp.text or "")[:300]

        logger.warning(
            "Supabase /auth/v1/verify failed: status=%s email=%s code=%s payload=%s",
            resp.status_code,
            clean_email,
            err_code or "unknown",
            raw_err,
        )
        err_msg_lower = err_msg.lower()

        if resp.status_code == 429 or "rate_limit" in err_code:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many verification attempts ({err_code or resp.status_code}): {err_msg or 'Please wait before trying again.'}",
            )
        if "otp_expired" in err_code or "expired" in err_msg_lower or "invalid" in err_msg_lower:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Verification failed ({err_code or resp.status_code}): {err_msg or 'Token has expired, is invalid, or was already used.'} If you requested multiple emails, use the newest 6-digit code.",
            )
        http_code = resp.status_code if 400 <= resp.status_code < 500 else status.HTTP_502_BAD_GATEWAY
        raise HTTPException(
            status_code=http_code,
            detail=f"Supabase OTP verification error ({err_code or resp.status_code}): {err_msg or _extract_supabase_error(resp, 'Verification failed.')}",
        )

    data = resp.json()
    if not isinstance(data, dict) or not data.get("access_token"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid verification response.",
        )
    return data


def supabase_logout_token(access_token: Optional[str]) -> None:
    """Revoke a Supabase access token session on Auth server and local revocation cache."""
    clean = _strip_bearer(access_token)
    if not clean:
        return
    revoke_access_token(clean)
    try:
        _supabase_auth_request("POST", "/logout", bearer_token=clean)
    except Exception:
        pass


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


_UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")


def verify_supabase_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Verify a Supabase Auth JWT access token.
    1. Rejects locally revoked tokens.
    2. Attempts asymmetric JWKS verification (ES256 / RS256).
    3. Attempts symmetric HS256 verification if JWT_SECRET_KEY is configured.
    4. Falls back to validating via Supabase Auth endpoint /auth/v1/user.
    """
    clean_token = _strip_bearer(token)
    if not clean_token or clean_token.startswith("adm.") or is_token_revoked(clean_token):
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
        secret_candidates: list = [settings.JWT_SECRET_KEY]
        try:
            secret_candidates.append(base64.b64decode(settings.JWT_SECRET_KEY))
        except Exception:
            pass
        for candidate_secret in secret_candidates:
            try:
                payload = jwt.decode(
                    clean_token,
                    candidate_secret,
                    algorithms=["HS256"],
                    options={"verify_aud": False},
                )
                formatted = _format_user_claims(payload)
                if formatted:
                    return formatted
            except ExpiredSignatureError:
                return None
            except Exception:
                continue

    return supabase_get_user(clean_token)


def _supabase_service_headers() -> Optional[Dict[str, str]]:
    """Return Supabase PostgREST headers authenticated strictly with the backend service-role key."""
    service_key = settings.effective_service_role_key
    if not service_key:
        return None
    return {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }


def supabase_get_admin_record(
    auth_user_id: str = "",
    email: str = "",
    user_access_token: str = "",
) -> Optional[Dict[str, Any]]:
    """
    Query public.admin using backend service-role credentials, or an authenticated
    admin's own Supabase JWT when RLS grants read-only self-select on active rows.
    Returns matched record dict or None; fails closed when unconfigured.
    """
    supabase_url = settings.effective_supabase_url
    headers = _supabase_service_headers()
    clean_user_token = (user_access_token or "").strip()
    if not headers and clean_user_token and settings.SUPABASE_ANON_KEY:
        headers = {
            "apikey": settings.SUPABASE_ANON_KEY,
            "Authorization": f"Bearer {clean_user_token}",
            "Content-Type": "application/json",
        }
    if not supabase_url or not headers:
        return None

    clean_uid = (auth_user_id or "").strip().lower()
    clean_email = (email or "").strip().lower()

    params: Dict[str, str] = {"select": "*", "limit": "5"}
    if clean_uid and _UUID_RE.match(clean_uid):
        params["auth_user_id"] = f"eq.{clean_uid}"
    elif clean_email and "@" in clean_email and " " not in clean_email:
        params["email"] = f"ilike.{clean_email}"
    else:
        return None

    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.get(f"{supabase_url}/rest/v1/admin", headers=headers, params=params)
            if resp.status_code != 200:
                return None
            rows = resp.json()
            if not isinstance(rows, list) or not rows:
                return None
            for row in rows:
                row_uid = str(row.get("auth_user_id") or "").strip().lower()
                row_email = (row.get("email") or "").strip().lower()
                if clean_uid and row_uid != clean_uid:
                    continue
                if clean_email and row_email != clean_email:
                    continue
                return {
                    "id": str(row.get("id") or ""),
                    "auth_user_id": row_uid,
                    "email": row_email,
                    "full_name": row.get("full_name") or "Shop Administrator",
                    "is_active": bool(row.get("is_active") is True),
                    "created_at": row.get("created_at"),
                }
    except Exception:
        return None
    return None


def supabase_admin_user_exists(auth_user_id: str, email: str = "") -> Optional[bool]:
    """
    Confirm via Supabase Admin Auth API that auth_user_id actually exists in auth.users
    and matches the expected email. Returns None if service-role key is not configured or request fails.
    """
    clean_uid = (auth_user_id or "").strip().lower()
    clean_email = (email or "").strip().lower()
    supabase_url = settings.effective_supabase_url
    headers = _supabase_service_headers()
    if not supabase_url or not headers or not _UUID_RE.match(clean_uid):
        return None
    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.get(f"{supabase_url}/auth/v1/admin/users/{clean_uid}", headers=headers)
            if resp.status_code == 404:
                return False
            if resp.status_code != 200:
                return None
            user_data = resp.json()
            auth_email = (user_data.get("email") or "").strip().lower()
            if clean_email and auth_email != clean_email:
                return False
            return True
    except Exception:
        return None
    return None


def _get_profiles_schema_info() -> Dict[str, str]:
    """Inspect and cache Supabase public.profiles column formats via PostgREST OpenAPI spec."""
    now = time.time()
    if _REST_SCHEMA_CACHE["fetched_at"] and (now - _REST_SCHEMA_CACHE["fetched_at"] < 300):
        return _REST_SCHEMA_CACHE
    supabase_url = settings.effective_supabase_url
    headers = _supabase_service_headers()
    if not supabase_url or not headers:
        return _REST_SCHEMA_CACHE
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(f"{supabase_url}/rest/v1/", headers=headers)
            if resp.status_code == 200:
                props = resp.json().get("definitions", {}).get("profiles", {}).get("properties", {})
                _REST_SCHEMA_CACHE["profiles_id_type"] = (props.get("id") or {}).get("format", "unknown")
                _REST_SCHEMA_CACHE["profiles_phone_type"] = (props.get("phone") or {}).get("format", "unknown")
                _REST_SCHEMA_CACHE["fetched_at"] = now
    except Exception:
        pass
    return _REST_SCHEMA_CACHE


def supabase_fetch_customer_profile(user_uuid: str, email: str = "") -> Optional[Dict[str, Any]]:
    """Fetch an existing customer row from Supabase public.profiles if schema uses UUIDs."""
    supabase_url = settings.effective_supabase_url
    headers = _supabase_service_headers()
    if not supabase_url or not headers or not _UUID_RE.match((user_uuid or "").strip()):
        return None
    schema_info = _get_profiles_schema_info()
    if schema_info.get("profiles_id_type") != "uuid":
        return None
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(
                f"{supabase_url}/rest/v1/profiles",
                headers=headers,
                params={"id": f"eq.{user_uuid.strip().lower()}", "select": "*", "limit": "1"},
            )
            if resp.status_code == 200:
                rows = resp.json()
                if isinstance(rows, list) and rows:
                    return rows[0]
    except Exception:
        pass
    return None


def supabase_sync_customer_profile(
    user_uuid: str,
    email: str,
    full_name: str = "",
    phone: str = "",
    business_name: str = "",
    address: str = "",
    avatar_url: str = "",
) -> Optional[Dict[str, Any]]:
    """
    Create or update a customer record in Supabase public.profiles without creating admin rows
    and without overwriting existing non-empty fields with blank values.
    """
    supabase_url = settings.effective_supabase_url
    headers = _supabase_service_headers()
    clean_uid = (user_uuid or "").strip().lower()
    clean_email = (email or "").strip().lower()
    if not supabase_url or not headers or not _UUID_RE.match(clean_uid):
        return None

    # Never auto-create a customer profile for an authorized administrator
    if supabase_get_admin_record(auth_user_id=clean_uid, email=clean_email):
        return None

    schema_info = _get_profiles_schema_info()
    if schema_info.get("profiles_id_type") != "uuid":
        return None

    existing = supabase_fetch_customer_profile(clean_uid, clean_email) or {}
    merged_full_name = (full_name or "").strip() or (existing.get("full_name") or "").strip() or (clean_email.split("@")[0] if clean_email else "Retail Partner")
    merged_phone = (phone or "").strip() or (str(existing.get("phone") or "").strip())
    merged_business = (business_name or "").strip() or (existing.get("business_name") or "").strip()
    merged_address = (address or "").strip() or (existing.get("address") or "").strip()

    payload: Dict[str, Any] = {
        "id": clean_uid,
        "full_name": merged_full_name,
        "email": clean_email,
        "phone": merged_phone or None,
        "business_name": merged_business or None,
        "address": merged_address or None,
        "role": "customer",
    }
    if avatar_url:
        payload["avatar_url"] = avatar_url

    upsert_headers = {**headers, "Prefer": "resolution=merge-duplicates,return=representation"}
    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.post(
                f"{supabase_url}/rest/v1/profiles",
                headers=upsert_headers,
                params={"on_conflict": "id"},
                json=payload,
            )
            if resp.status_code in (200, 201):
                rows = resp.json()
                return rows[0] if isinstance(rows, list) and rows else payload
    except Exception:
        pass
    return None


def _verify_admin_claims_against_table(claims: Dict[str, Any], access_token: str) -> Optional[Dict[str, Any]]:
    """Enforce strict server-side public.admin verification for an authenticated Supabase JWT."""
    uid = (claims.get("sub") or claims.get("id") or "").strip().lower()
    email = (claims.get("email") or "").strip().lower()
    if not uid or not email:
        return None

    admin_record = supabase_get_admin_record(
        auth_user_id=uid,
        email=email,
        user_access_token=access_token,
    )
    if not admin_record or not admin_record.get("is_active"):
        return None
    if admin_record.get("auth_user_id") != uid or admin_record.get("email") != email:
        return None

    return {
        "id": admin_record["id"] or uid,
        "auth_user_id": uid,
        "sub": uid,
        "email": email,
        "name": admin_record.get("full_name") or claims.get("full_name") or "Shop Administrator",
        "is_active": True,
        "role": "admin",
        "access_token": access_token,
    }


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
    claims = verify_supabase_token(candidate)
    if not claims:
        return None
    return _verify_admin_claims_against_table(claims, candidate)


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

    claims = verify_supabase_token(candidate)
    if not claims:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired administrator session. Please sign in again.",
        )

    verified_admin = _verify_admin_claims_against_table(claims, candidate)
    if not verified_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Active administrator privileges required.",
        )
    return verified_admin
