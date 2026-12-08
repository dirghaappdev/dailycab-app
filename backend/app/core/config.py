import os
from typing import List


class Settings:
    PROJECT_NAME: str = "DailyCab Unified API"
    API_V1_PREFIX: str = "/api/v1"
    APP_VERSION: str = "2.0.0"
    BUILD_NUMBER: str = "2026.12.01"

    # PostgreSQL primary connection string (override via DATABASE_URL env var)
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://dailycab:dailycab_secret@localhost:5432/dailycab_db",
    )

    SECRET_KEY: str = os.getenv("SECRET_KEY", "change-this-dailycab-super-secret-jwt-key-in-prod")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))  # 7 days

    # Option 1: Single Super Admin bootstrap via environment variables / CLI (6-digit PIN)
    SUPERADMIN_NAME: str = os.getenv("SUPERADMIN_NAME", "DailyCab Super Admin")
    SUPERADMIN_PHONE: str = os.getenv("SUPERADMIN_PHONE", "9529657000")
    SUPERADMIN_EMAIL: str = os.getenv("SUPERADMIN_EMAIL", "superadmin@dailycab.co.in")
    SUPERADMIN_PIN: str = os.getenv("SUPERADMIN_PIN", "654321")
    SUPERADMIN_CITY: str = os.getenv("SUPERADMIN_CITY", "Shrirampur")
    MAX_PIN_ATTEMPTS: int = int(os.getenv("MAX_PIN_ATTEMPTS", "5"))
    PIN_LOCKOUT_MINUTES: int = int(os.getenv("PIN_LOCKOUT_MINUTES", "15"))

    CORS_ORIGINS: List[str] = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,https://dailycab.co.in",
        ).split(",")
        if o.strip()
    ]


settings = Settings()
