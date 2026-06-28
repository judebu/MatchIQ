from functools import lru_cache
from typing import Optional
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://matchiq:matchiq@localhost:5432/matchiq"
    database_ssl_mode: Optional[str] = None
    frontend_origin: str = "http://localhost:3000"
    monte_carlo_runs: int = 25000
    create_tables_on_startup: bool = False

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.database_url
        if self.database_url.startswith("postgres://"):
            url = self.database_url.replace("postgres://", "postgresql+psycopg://", 1)
        elif self.database_url.startswith("postgresql://"):
            url = self.database_url.replace("postgresql://", "postgresql+psycopg://", 1)

        if url.startswith("postgresql") and self.database_ssl_mode:
            parts = urlsplit(url)
            query = dict(parse_qsl(parts.query, keep_blank_values=True))
            query.setdefault("sslmode", self.database_ssl_mode)
            query.setdefault("connect_timeout", "10")
            url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))

        return url

    @property
    def sqlalchemy_connect_args(self) -> dict[str, object]:
        if self.sqlalchemy_database_url.startswith("sqlite"):
            return {"check_same_thread": False}
        return {}


@lru_cache
def get_settings() -> Settings:
    return Settings()

