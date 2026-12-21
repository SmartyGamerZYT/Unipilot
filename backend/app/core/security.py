import base64
import json
import time
from datetime import datetime, timedelta
from typing import Optional, Dict, Any, List
from urllib.parse import urlparse

import bcrypt
import httpx
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from cryptography.exceptions import InvalidSignature
from jose import jwt, JWTError
from backend.app.core.config import settings

# In-memory JWKS cache for Neon Auth EdDSA (Ed25519) public keys
_jwks_cache: List[Dict[str, Any]] = []
_jwks_cached_at: float = 0.0
_JWKS_CACHE_TTL_SECONDS = 600.0


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * ((4 - len(segment) % 4) % 4)
    return base64.urlsafe_b64decode((segment + padding).encode("ascii"))


async def _get_neon_jwks(force_refresh: bool = False) -> List[Dict[str, Any]]:
    global _jwks_cache, _jwks_cached_at
    now = time.time()
    if not force_refresh and _jwks_cache and (now - _jwks_cached_at) < _JWKS_CACHE_TTL_SECONDS:
        return _jwks_cache

    jwks_url = settings.NEON_AUTH_JWKS_URL
    if not jwks_url:
        return []

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(jwks_url)
            resp.raise_for_status()
            data = resp.json()
            keys = data.get("keys") if isinstance(data, dict) else []
            if isinstance(keys, list) and keys:
                _jwks_cache = keys
                _jwks_cached_at = now
                return keys
    except Exception:
        # Return stale cache if available during transient network hiccups
        if _jwks_cache:
            return _jwks_cache
    return []


async def _verify_neon_eddsa_token(token: str) -> Optional[Dict[str, Any]]:
    """Verify an EdDSA (Ed25519) JWT issued by Neon Auth (Managed Better Auth)."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, signature_b64 = parts
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if header.get("alg") != "EdDSA":
            return None

        kid = header.get("kid")
        keys = await _get_neon_jwks(force_refresh=False)
        jwk = next((k for k in keys if (not kid or k.get("kid") == kid)), None)
        if not jwk and kid:
            keys = await _get_neon_jwks(force_refresh=True)
            jwk = next((k for k in keys if k.get("kid") == kid), None)
        if not jwk or jwk.get("kty") != "OKP" or jwk.get("crv") != "Ed25519" or not jwk.get("x"):
            return None

        pub_bytes = _b64url_decode(jwk["x"])
        public_key = Ed25519PublicKey.from_public_bytes(pub_bytes)
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        signature = _b64url_decode(signature_b64)
        public_key.verify(signature, signing_input)

        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        now = int(time.time())
        exp = payload.get("exp")
        if exp is not None and int(exp) < now:
            return None

        iss = str(payload.get("iss") or "").rstrip("/")
        expected_base = settings.NEON_AUTH_BASE_URL.rstrip("/")
        expected_origin = ""
        if expected_base:
            parsed = urlparse(expected_base)
            expected_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
        if iss and expected_base and iss not in {expected_base, expected_origin}:
            return None

        payload["_auth_provider"] = "neon_auth"
        return payload
    except (InvalidSignature, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return None


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Safely verify a plain text password against a bcrypt hash."""
    try:
        if not plain_password or not hashed_password:
            return False
        password_bytes = plain_password.encode('utf-8')[:72]
        hashed_bytes = hashed_password.encode('utf-8')
        return bcrypt.checkpw(password_bytes, hashed_bytes)
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    """Safely generate bcrypt password hash."""
    password_bytes = password.encode('utf-8')[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password_bytes, salt).decode('utf-8')


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create local JWT access token backed by SQLite/Postgres."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt


async def verify_token_payload(token: str) -> Optional[Dict[str, Any]]:
    """Verify a signed JWT from either Neon Auth (EdDSA) or local auth (HS256).

    Never trust unverified token claims: doing so would let a caller impersonate
    another user simply by supplying a crafted token.
    """
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
        if header.get("alg") == "EdDSA":
            return await _verify_neon_eddsa_token(token)
    except Exception:
        pass

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        payload["_auth_provider"] = "local"
        return payload
    except JWTError:
        return None
