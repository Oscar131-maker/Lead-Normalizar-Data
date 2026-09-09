import secrets
import time
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Cookie, HTTPException, status

from app.config import settings

COOKIE_NAME = "access_token"
ALGORITHM = "HS256"


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def verify_credentials(username: str, password: str) -> bool:
    # secrets.compare_digest runs in constant time, so a mismatched
    # username can't be distinguished (via response timing) from a
    # mismatched password — both branches always execute.
    username_ok = secrets.compare_digest(username, settings.AUTH_USERNAME)
    password_ok = verify_password(password, settings.AUTH_PASSWORD_HASH)
    return username_ok and password_ok


def create_access_token(username: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": username,
        "iat": now,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> str:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión inválida o expirada.",
        ) from exc
    return payload["sub"]


def get_current_user(access_token: str | None = Cookie(default=None, alias=COOKIE_NAME)) -> str:
    if not access_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="No has iniciado sesión.")
    return decode_access_token(access_token)


# --- Brute-force protection --------------------------------------------
# In-memory sliding-window limiter keyed by client IP. This is enough for
# a single-instance deployment; if this ever runs as multiple
# workers/instances behind a load balancer, back this with a shared store
# (e.g. Redis) instead so limits are enforced globally.
_FAILED_ATTEMPTS: dict[str, list[float]] = {}
MAX_ATTEMPTS = 5
WINDOW_SECONDS = 15 * 60


def check_rate_limit(client_ip: str) -> None:
    now = time.time()
    attempts = [t for t in _FAILED_ATTEMPTS.get(client_ip, []) if now - t < WINDOW_SECONDS]
    _FAILED_ATTEMPTS[client_ip] = attempts
    if len(attempts) >= MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Demasiados intentos fallidos. Intenta de nuevo en unos minutos.",
        )


def register_failed_attempt(client_ip: str) -> None:
    _FAILED_ATTEMPTS.setdefault(client_ip, []).append(time.time())


def reset_attempts(client_ip: str) -> None:
    _FAILED_ATTEMPTS.pop(client_ip, None)
