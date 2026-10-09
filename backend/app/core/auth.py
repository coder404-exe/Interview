"""
Supabase JWT dependency for FastAPI.
Validates the Bearer token issued by Supabase Auth and returns the user's sub (UUID).
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from app.core.config import settings
import httpx

bearer_scheme = HTTPBearer()

_jwks_cache: dict | None = None


def _get_supabase_jwks() -> dict:
    """Fetch Supabase JWKS (with simple in-process cache)."""
    global _jwks_cache
    if _jwks_cache is None:
        url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        response = httpx.get(url, timeout=10)
        response.raise_for_status()
        _jwks_cache = response.json()
    return _jwks_cache


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> str:
    """
    Validate the Supabase JWT and return the user's UUID (sub claim).
    Raises HTTP 401 if the token is invalid or expired.
    """
    token = credentials.credentials
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        jwks = _get_supabase_jwks()
        # Decode with JWKS — jose handles key selection by kid
        payload = jwt.decode(
            token,
            jwks,
            algorithms=["RS256"],
            audience="authenticated",
        )
        user_id: str | None = payload.get("sub")
        if user_id is None:
            raise credentials_exception
        return user_id
    except Exception as e:
        import logging
        logging.error(f"JWT Validation Error: {e}")
        raise credentials_exception
