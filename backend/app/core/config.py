from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# .env lives at the project root (one level above this file's parent packages)
_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    PROJECT_NAME: str = "InterviewAI"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Supabase
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # Database — Supabase Postgres connection string
    DATABASE_URL: str = "postgresql+psycopg2://postgres:password@localhost:5432/interviewai"

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379

    # Local ML Inference Service
    INFERENCE_SERVICE_URL: str = "http://localhost:8000"
    INFERENCE_API_KEY: str = "dev-api-key"

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
        env_ignore_empty=True,
        extra="ignore",
    )


settings = Settings()
