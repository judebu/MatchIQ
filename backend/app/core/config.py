from functools import lru_cache
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://matchiq:matchiq@localhost:5432/matchiq"
    database_ssl_mode: Optional[str] = None
    frontend_origin: str = "http://localhost:3000"
    monte_carlo_runs: int = 25000

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url.startswith("postgres://"):
            return self.database_url.replace("postgres://", "postgresql+psycopg://", 1)
        if self.database_url.startswith("postgresql://"):
            return self.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
        return self.database_url

    @property
    def sqlalchemy_connect_args(self) -> dict[str, object]:
        if self.sqlalchemy_database_url.startswith("sqlite"):
            return {"check_same_thread": False}
        if self.sqlalchemy_database_url.startswith("postgresql") and self.database_ssl_mode:
            return {"sslmode": self.database_ssl_mode}
        return {}


@lru_cache
def get_settings() -> Settings:
    return Settings()
