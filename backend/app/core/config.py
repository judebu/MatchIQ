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
        url = self.database_url
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg://", 1)
        elif url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        
        # Append SSL mode to URL if specified
        if self.database_ssl_mode and "?" not in url:
            url += f"?sslmode={self.database_ssl_mode}"
        
        return url

    @property
    def sqlalchemy_connect_args(self) -> dict[str, object]:
        if self.sqlalchemy_database_url.startswith("sqlite"):
            return {"check_same_thread": False}
        return {}


@lru_cache
def get_settings() -> Settings:
    return Settings()

