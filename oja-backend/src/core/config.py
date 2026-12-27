from functools import lru_cache
import json
from typing import Annotated, List, Literal

from pydantic import Field, PostgresDsn, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


DEFAULT_ALLOWED_ORIGINS: List[str] = [
    "http://localhost:5173",
    "http://*.localhost:5173",
    "http://localhost:5174",
    "http://*.localhost:5174",
    "http://localhost:5175",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:5175",
]


class Settings(BaseSettings):
    """
    Application settings following Twelve-Factor App principles.
    Values are loaded from environment variables or a .env file.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Core settings
    SECRET_KEY: SecretStr = Field(
        description="Used for session signing and other crypto ops",
        default=SecretStr("secret_key"),
    )
    DEBUG: bool = Field(default=False)

    # Database (asyncpg driver)
    DATABASE_URL: PostgresDsn = Field(
        description="PostgreSQL connection string, e.g. postgresql+asyncpg://user:pass@localhost:5432/db",
        default=PostgresDsn(
            "postgresql+asyncpg://user:pass@localhost:5432/db"),
    )

    # Database (psycopg3 driver)
    DATABASE_URL_MIGRATION: PostgresDsn = Field(
        description="PostgreSQL connection string, e.g. postgresql://user:pass@localhost:5432/db",
        default=PostgresDsn("postgresql://user:pass@localhost:5432/db"),
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _normalize_async_database_url(cls, v: object) -> object:
        if not isinstance(v, str):
            return v
        if v.startswith("postgres://"):
            return "postgresql+asyncpg://" + v[len("postgres://") :]
        if v.startswith("postgresql://"):
            return "postgresql+asyncpg://" + v[len("postgresql://") :]
        return v

    @field_validator("DATABASE_URL_MIGRATION", mode="before")
    @classmethod
    def _normalize_migration_database_url(cls, v: object) -> object:
        if not isinstance(v, str):
            return v
        if v.startswith("postgres://"):
            return "postgresql+psycopg://" + v[len("postgres://") :]
        if v.startswith("postgresql://"):
            return "postgresql+psycopg://" + v[len("postgresql://") :]
        if v.startswith("postgresql+asyncpg://"):
            return "postgresql+psycopg://" + v[len("postgresql+asyncpg://") :]
        return v

    # App-specific
    ENVIRONMENT: Literal["development", "production"] = Field(
        description="The environment the app is running in", default="development"
    )
    APP_SESSION_LIFETIME: int = Field(
        description="The lifetime of a session", default=7
    )
    API_V1_STR: str = "api/v1"
    ALLOWED_ORIGINS: Annotated[List[str], NoDecode] = Field(
        description="Allowed origins for CORS",
        default_factory=lambda: list(DEFAULT_ALLOWED_ORIGINS),
    )

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def _parse_allowed_origins(cls, v: object) -> object:
        if v is None:
            return list(DEFAULT_ALLOWED_ORIGINS)
        if isinstance(v, list):
            return v
        if isinstance(v, str):
            raw = v.strip()
            if not raw:
                return list(DEFAULT_ALLOWED_ORIGINS)
            if raw.startswith("["):
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    return [str(x).strip() for x in parsed if str(x).strip()]
            return [item.strip() for item in raw.split(",") if item.strip()]
        return v

    # Third party integrations
    CLOUDINARY_NAME: str = Field(
        description="Cloudinary cloud name",
        default="N/A",
    )
    CLOUDINARY_API_KEY: str = Field(
        description="Cloudinary API key",
        default="N/A",
    )
    CLOUDINARY_API_SECRET: str = Field(
        description="Cloudinary API secret",
        default="N/A",
    )

    # Email delivery (Resend)
    RESEND_API_KEY: str = Field(
        description="Resend API key for transactional email",
        default="N/A",
    )
    RESEND_FROM: str = Field(
        description="Verified 'From' address used by Resend",
        default="Oja <onboarding@resend.dev>",
    )

    # Payments (Paystack)
    PAYSTACK_SECRET_KEY: str = Field(
        description="Paystack secret key",
        default="N/A",
    )
    PAYSTACK_PUBLIC_KEY: str = Field(
        description="Paystack public key (used client-side)",
        default="N/A",
    )
    PAYSTACK_API_URL: str = Field(
        description="Paystack API base URL",
        default="https://api.paystack.co",
    )
    PAYSTACK_WEBHOOK_SECRET: str = Field(
        description="Optional override secret for Paystack webhook HMAC verification",
        default="",
    )

    # Observability & Security
    LOG_LEVEL: str = Field(default="INFO")
    RATE_LIMIT_ENABLED: bool = Field(default=True)
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = Field(default=180)
    RATE_LIMIT_AUTH_PER_MINUTE: int = Field(default=30)

    # Frontend URLs (used for email links / payment callbacks)
    FRONTEND_APP_URL: str = Field(
        description="Dashboard app base URL",
        default="http://localhost:5173",
    )
    FRONTEND_STOREFRONT_URL: str = Field(
        description="Storefront base URL",
        default="http://localhost:5174",
    )

    # Platform Admin bootstrap credentials
    PLATFORM_ADMIN_EMAIL: str = Field(
        description="Default platform admin email seeded on startup",
        default="biteatertest@gmail.com",
    )
    PLATFORM_ADMIN_PASSWORD: str = Field(
        description="Default platform admin password seeded on startup",
        default="password",
    )

    @property
    def is_production(self):
        return self.ENVIRONMENT == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings: Settings = get_settings()
