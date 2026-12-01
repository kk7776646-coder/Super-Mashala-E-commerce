from datetime import datetime, timedelta
from typing import Optional, Any, Union, Dict
import hashlib
import hmac
import time
import base64
import json
from fastapi import Depends, HTTPException, status, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
import httpx

from .config import settings

security_bearer = HTTPBearer(auto_error=False)

# In-memory JWKS cache for Supabase ES256/RS256 verification
_JWKS_CACHE: Dict[str, Any] = {
    "keys": None,
    "fetched_at": 0.0,
}
_JWKS_TTL_SECONDS = 3600


def verify_password(plain_password: str, hashed_password: str) -> bool:
    salt = "super_mashala_salt_2026"
    test_hash = hashlib.sha256((plain_password + salt).encode('utf-8')).hexdigest()
    return test_hash == hashed_password or plain_password == hashed_password


def get_password_hash(password: str) -> str:
    salt = "super_mashala_salt_2026"
    return hashlib.sha256((password + salt).encode('utf-8')).hexdigest()


def create_admin_session_token(email: str, ttl_seconds: int = 60 * 60 * 24 * 7) -> str:
    """Create an HMAC-SHA256 signed admin session token that survives worker restarts."""
    exp = int(time.time()) + ttl_seconds
    payload_dict = {"email": email.lower().strip(), "role": "admin", "exp": exp}
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload_dict).encode("utf-8")).decode("utf-8").rstrip("=")
    sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"adm.{payload_b64}.{sig}"


def verify_admin_session_token(token: Optional[str]) -> Optional[Dict[str, Any]]:
    """Verify an HMAC-signed admin session token."""
    if not token or not isinstance(token, str):
        return None
    clean = token.strip()
    if clean.lower().startswith("bearer "):
        clean = clean[7:].strip()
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
        if data.get("role") != "admin" or not data.get("email"):
            return None
        return data
    except Exception:
        return None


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
    user_id = payload.get("sub") or payload.get("id")
    if not user_id:
        return None
    meta = payload.get("user_metadata") or {}
    return {
        "id": user_id,
        "sub": user_id,
        "email": payload.get("email", ""),
        "phone": payload.get("phone") or meta.get("phone") or meta.get("mobile_number") or "",
        "role": payload.get("role", "authenticated"),
        "user_metadata": meta,
        "full_name": meta.get("full_name") or meta.get("name") or "",
        "shop_name": meta.get("shop_name", ""),
        "delivery_address": meta.get("delivery_address", ""),
        "city": meta.get("city", ""),
        "area_locality": meta.get("area_locality", ""),
        "avatar_url": meta.get("avatar_url") or meta.get("picture") or "",
    }


def verify_supabase_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Verifies a Supabase Auth JWT token.
    1. Attempts asymmetric JWKS verification (ES256 / RS256).
    2. Attempts symmetric HS256 verification if JWT_SECRET_KEY is configured.
    3. Falls back to validating via Supabase Auth API endpoint /auth/v1/user.
    """
    if not token or not isinstance(token, str):
        return None

    clean_token = token.strip()
    if clean_token.lower().startswith("bearer "):
        clean_token = clean_token[7:].strip()

    # Reject admin tokens here so customer/admin namespaces remain separate
    if clean_token.startswith("adm."):
        return None

    # 1. Inspect unverified header to check signing algorithm
    try:
        header = jwt.get_unverified_header(clean_token)
        alg = header.get("alg", "")
    except Exception:
        alg = ""

    # 1a. Asymmetric verification via Supabase JWKS (ES256 / RS256)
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
                    except Exception:
                        pass
            except Exception:
                pass

    # 1b. Local HS256 JWT verification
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
        except Exception:
            pass

    # 2. Remote verification against Supabase Auth API
    supabase_url = settings.effective_supabase_url
    api_key = settings.SUPABASE_ANON_KEY or settings.effective_service_role_key
    if supabase_url and api_key:
        try:
            with httpx.Client(timeout=5.0) as client:
                resp = client.get(
                    f"{supabase_url}/auth/v1/user",
                    headers={
                        "Authorization": f"Bearer {clean_token}",
                        "apikey": api_key,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    formatted = _format_user_claims(data)
                    if formatted:
                        return formatted
        except Exception:
            pass

    return None


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer)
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
    return user


async def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer)
) -> Optional[Dict[str, Any]]:
    if not credentials or not credentials.credentials:
        return None
    return verify_supabase_token(credentials.credentials)


async def get_optional_admin(
    x_admin_token: Optional[str] = Header(default=None, alias="X-Admin-Token"),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
) -> Optional[Dict[str, Any]]:
    if x_admin_token:
        admin_data = verify_admin_session_token(x_admin_token)
        if admin_data:
            return admin_data
    if credentials and credentials.credentials:
        admin_data = verify_admin_session_token(credentials.credentials)
        if admin_data:
            return admin_data
    return None


async def get_current_admin(
    admin_user: Optional[Dict[str, Any]] = Depends(get_optional_admin)
) -> Dict[str, Any]:
    if not admin_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrator authentication required.",
        )
    return admin_user
