from pydantic import model_validator
from pydantic_settings import BaseSettings
from typing import Optional, List
from pathlib import Path
from dotenv import load_dotenv
import json

# Always load backend/.env, even if uvicorn is started from another directory.
BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env", override=True)


class Settings(BaseSettings):
    # App
    APP_NAME: str = "AI Procurement System"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False
    
    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/procurement_db"
    
    # Security
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # AI Provider Configuration
    # smart = try Grok, ChatGPT, Kimi, Claude, then Gemini
    AI_PROVIDER: str = "smart"
    
    # OpenAI / ChatGPT
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o"
    
    # xAI Grok
    XAI_API_KEY: Optional[str] = None
    GROK_MODEL: str = "grok-4"
    
    # Anthropic Claude
    ANTHROPIC_API_KEY: Optional[str] = None
    ANTHROPIC_MODEL: str = "claude-sonnet-4-5"
    
    # Moonshot Kimi
    MOONSHOT_API_KEY: Optional[str] = None
    MOONSHOT_MODEL: str = "moonshot-v1-auto"
    MOONSHOT_BASE_URL: str = "https://api.moonshot.ai/v1"
    
    # OpenRouter (one key can serve Grok, ChatGPT, Kimi, and Claude)
    OPENROUTER_API_KEY: Optional[str] = None
    
    # Google Gemini (Free tier available)
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-flash-lite-latest"
    
    # Hugging Face (Free tier available)
    HUGGINGFACE_API_KEY: Optional[str] = None
    HUGGINGFACE_MODEL: str = "mistralai/Mixtral-8x7B-Instruct-v0.1"  # or "meta-llama/Llama-2-7b-chat-hf"
    
    # Supabase
    SUPABASE_URL: Optional[str] = None
    SUPABASE_ANON_KEY: Optional[str] = None
    SUPABASE_PUBLISHABLE_KEY: Optional[str] = None
    SUPABASE_SERVICE_ROLE_KEY: Optional[str] = None
    SUPABASE_SECRET_KEY: Optional[str] = None
    SUPABASE_JWKS_URL: Optional[str] = None

    @model_validator(mode="after")
    def fill_supabase_key_aliases(self):
        if not self.SUPABASE_ANON_KEY:
            self.SUPABASE_ANON_KEY = self.SUPABASE_PUBLISHABLE_KEY
        if not self.SUPABASE_SERVICE_ROLE_KEY:
            self.SUPABASE_SERVICE_ROLE_KEY = self.SUPABASE_SECRET_KEY
        if not self.SMTP_PASSWORD:
            self.SMTP_PASSWORD = self.RESEND_API_KEY
        return self
    
    # CORS - Allow frontend origins
    # Can be a list or JSON string from .env
    # Network IPs will be added automatically by setup-network-access.ps1
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:8081",
        "http://127.0.0.1:3000",  # Alternative localhost format
        "http://127.0.0.1:8081",
        "https://procurex-woad.vercel.app",
        # Network access origins will be added here by setup script
        # Example: "http://192.168.1.100:3000"
    ]
    
    @classmethod
    def parse_env_var(cls, field_name: str, raw_val: str) -> any:
        """Custom parser for CORS_ORIGINS to handle JSON strings from .env"""
        if field_name == 'CORS_ORIGINS':
            try:
                # Try to parse as JSON first (for .env files)
                parsed = json.loads(raw_val)
                if isinstance(parsed, list):
                    return parsed
            except (json.JSONDecodeError, TypeError):
                pass
            # If not JSON, treat as comma-separated string
            return [origin.strip() for origin in raw_val.split(',') if origin.strip()]
        return cls.json_schema_extra(field_name, raw_val) if hasattr(cls, 'json_schema_extra') else raw_val
    
    # Redis (for Celery)
    REDIS_URL: str = "redis://localhost:6379/0"
    
    SUPERADMIN_EMAIL: str = "stepheniwewezinem@gmail.com"
    ADMIN_EMAILS: str = "stepheniwewezinem@gmail.com"

    @property
    def superadmin_email(self) -> str:
        return (self.SUPERADMIN_EMAIL or "stepheniwewezinem@gmail.com").strip().lower()

    @property
    def admin_email_list(self) -> List[str]:
        return [self.superadmin_email]

    # Tax (Nigeria defaults)
    VAT_RATE: float = 7.5
    WHT_RATE: float = 5.0
    # CIT tiers by annual turnover (NGN). Adjust if FIRS thresholds change.
    CIT_SMALL_TURNOVER: float = 25_000_000
    CIT_MEDIUM_TURNOVER: float = 100_000_000
    CIT_SMALL_RATE: float = 0.0
    CIT_MEDIUM_RATE: float = 20.0
    CIT_LARGE_RATE: float = 30.0
    BISONBOOK_STORAGE_QUOTA_MB: int = 1024
    SUPABASE_STORAGE_BUCKET: str = "bisonbook"

    # Email
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_EMAIL: Optional[str] = None
    SMTP_FROM_NAME: str = "ProcureX"
    RESEND_API_KEY: Optional[str] = None
    
    class Config:
        env_file = str(BACKEND_DIR / ".env")
        env_file_encoding = "utf-8"
        case_sensitive = True


settings = Settings()



