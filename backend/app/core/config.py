from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Document Signature API"
    api_prefix: str = "/api"
    database_url: str = "sqlite:///./signature_app.db"
    secret_key: str = "change-this-secret-in-production"
    algorithm: str = "HS256"
    access_token_minutes: int = 60
    public_link_hours: int = 72
    max_upload_mb: int = 20
    cors_origins: str = "http://localhost:5173"
    storage_dir: Path = Path("app/uploads")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
