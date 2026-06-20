"""Application configuration, loaded from environment / .env file."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Project root (kscribe/) — used for default data locations.
ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data"
RECORDINGS_DIR = DATA_DIR / "recordings"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- Auth ---
    # Override in production via the SECRET_KEY env var.
    secret_key: str = "dev-insecure-change-me-please"
    jwt_algorithm: str = "HS256"
    # Long-lived tokens: this is a local LAN app, minimizing re-login friction.
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    # --- Database ---
    database_url: str = f"sqlite:///{(DATA_DIR / 'kscribe.db').as_posix()}"

    # --- Audio / ASR ---
    # The browser AudioWorklet streams raw 16-bit PCM, mono, at this rate.
    sample_rate: int = 16000
    channels: int = 1
    sample_width: int = 2  # bytes per sample (16-bit)
    save_recordings: bool = True

    # faster-whisper model. "base" / "small" are good CPU defaults; use
    # "medium"/"large-v3" with a GPU. device="auto" picks CUDA if available.
    whisper_model: str = "base"
    whisper_device: str = "auto"
    whisper_compute_type: str = "default"

    # --- LLM (Anthropic) ---
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-4-8"
    summary_max_tokens: int = 4096

    # --- Google OAuth (social login + Gmail send) ---
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8000/api/auth/google/callback"
    # gmail.send lets the app email as the logged-in user. Drop it to do
    # identity-only login.
    google_scopes: str = (
        "openid email profile https://www.googleapis.com/auth/gmail.send"
    )
    # Where the callback bounces the user back to (with the minted JWT).
    frontend_url: str = "http://localhost:3000"

    # --- Email (SMTP) ---
    # Leave smtp_host blank to disable email dispatch. For Gmail use
    # smtp.gmail.com:587 with an app password.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""  # defaults to smtp_user if blank
    smtp_starttls: bool = True

    # --- CORS ---
    cors_origins: list[str] = ["*"]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

# Ensure data directories exist on import.
DATA_DIR.mkdir(parents=True, exist_ok=True)
RECORDINGS_DIR.mkdir(parents=True, exist_ok=True)
