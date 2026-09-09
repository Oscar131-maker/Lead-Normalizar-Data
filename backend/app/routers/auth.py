from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app import schemas
from app.auth import (
    COOKIE_NAME,
    check_rate_limit,
    create_access_token,
    get_current_user,
    register_failed_attempt,
    reset_attempts,
    verify_credentials,
)
from app.config import settings

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=schemas.AuthUser)
def login(payload: schemas.LoginRequest, request: Request, response: Response):
    client_ip = _client_ip(request)
    check_rate_limit(client_ip)

    if not verify_credentials(payload.username, payload.password):
        register_failed_attempt(client_ip)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario o contraseña incorrectos.")

    reset_attempts(client_ip)
    token = create_access_token(payload.username)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )
    return schemas.AuthUser(username=payload.username)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, path="/")
    return None


@router.get("/me", response_model=schemas.AuthUser)
def me(username: str = Depends(get_current_user)):
    return schemas.AuthUser(username=username)
