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

    CORS_ORIGINS: List[str] = [
        o.strip()
        for o in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,https://dailycab.co.in",
        ).split(",")
        if o.strip()
    ]


settings = Settings()
