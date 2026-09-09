import os

import bcrypt


def _normalize_db_url(url: str) -> str:
    # Railway/Heroku-style Postgres URLs use the "postgres://" scheme,
    # but SQLAlchemy 2.x requires "postgresql://".
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://"):]
    return url


class Settings:
    DATABASE_URL: str = _normalize_db_url(
        os.getenv("DATABASE_URL", "sqlite:///./dev.db")
    )
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "*").split(",")
        if origin.strip()
    ]
    MAX_UPLOAD_MB: int = int(os.getenv("MAX_UPLOAD_MB", "50"))
    ENV: str = os.getenv("ENV", "development")

    # --- Auth -----------------------------------------------------------
    # Single-user login, credentials supplied entirely via env vars — no
    # registration, no user table. The password is only ever stored as a
    # bcrypt hash, never in plaintext, even in .env.
    AUTH_USERNAME: str = os.getenv("AUTH_USERNAME", "admin")
    AUTH_PASSWORD_HASH: str = os.getenv("AUTH_PASSWORD_HASH", "")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480"))
    # Cross-site cookies (frontend and backend on different domains, e.g.
    # Netlify + Railway) require SameSite=None + Secure in production;
    # locally over http, Lax + non-secure is what browsers will accept.
    COOKIE_SECURE: bool = os.getenv("ENV", "development") == "production"
    COOKIE_SAMESITE: str = "none" if os.getenv("ENV", "development") == "production" else "lax"


settings = Settings()

if settings.ENV == "production":
    if not settings.AUTH_PASSWORD_HASH or not settings.SECRET_KEY:
        raise RuntimeError(
            "AUTH_PASSWORD_HASH y SECRET_KEY son obligatorios cuando ENV=production. "
            "Genera un hash con: "
            "python -c \"import bcrypt; print(bcrypt.hashpw(b'tu-clave', bcrypt.gensalt()).decode())\""
        )
    if "*" in settings.CORS_ORIGINS:
        raise RuntimeError(
            "CORS_ORIGINS no puede ser '*' en producción (rompe las cookies de sesión y expone la API "
            "a cualquier origen). Configura el dominio exacto del frontend."
        )
else:
    # Convenience defaults so `uvicorn app.main:app` just works locally
    # without any .env — never used when ENV=production (guarded above).
    if not settings.SECRET_KEY:
        settings.SECRET_KEY = "dev-only-insecure-secret-change-me"
    if not settings.AUTH_PASSWORD_HASH:
        settings.AUTH_PASSWORD_HASH = bcrypt.hashpw(b"admin", bcrypt.gensalt()).decode()
