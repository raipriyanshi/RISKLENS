from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-backed runtime settings for RiskLens."""

    app_name: str = "RiskLens — Rule-Based Phishing Detection System"
    env: str = "development"

    admin_username: str = "admin"
    admin_password: str = "change-me-admin-pass"
    jwt_secret: str = "dev-only-secret-change-in-production"
    token_expire_minutes: int = 480

    db_path: str = "data/risklens.db"
    rules_path: str = "rules/rules.yaml"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    rate_limit_per_min: int = 30
    google_safe_browsing_api_key: str = ""
    enable_speech_to_text: bool = False

    model_config = SettingsConfigDict(
        env_prefix="RISKLENS_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def base_dir(self) -> Path:
        return Path(__file__).resolve().parent.parent

    @property
    def resolved_db_path(self) -> Path:
        p = Path(self.db_path)
        return p if p.is_absolute() else (self.base_dir / p)

    @property
    def resolved_rules_path(self) -> Path:
        p = Path(self.rules_path)
        return p if p.is_absolute() else (self.base_dir / p)


@lru_cache
def get_settings() -> Settings:
    return Settings()


DEFAULT_RUNTIME_CONFIG = {
    "max_image_size_mb": 15,
    "max_video_size_mb": 50,
    "max_video_duration_sec": 60,
    "supported_image_formats": ["jpg", "jpeg", "png", "webp"],
    "supported_video_formats": ["mp4", "mov", "avi"],
    "suspicious_score_threshold": 30,
    "low_risk_max_score": 15,
    "enable_google_safe_browsing": True,
    "enable_speech_to_text": False,
}
