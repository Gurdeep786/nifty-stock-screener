from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from typing import Optional


class Settings(BaseSettings):
    PROJECT_NAME: str = "Automatic Technical Discovery Engine"
    API_V1_STR: str = "/api/v1/technical"
    
    # Database config (PostgreSQL by default, SQLite fallback for unit/integration testing)
    DATABASE_URL: str = Field(
        default="postgresql+psycopg2://postgres:postgres@localhost:5432/stock_screener",
        description="Database connection URL"
    )
    
    # Market Data
    DEFAULT_HISTORY_YEARS: int = 2
    MARKET_TIMEZONE: str = "Asia/Kolkata"
    DATA_PROVIDER: str = "yfinance"
    
    # Official NSE NIFTY 500 Constituent CSV URL
    NIFTY500_URL: str = "https://archives.nseindia.com/content/indices/ind_nifty500list.csv"
    
    # Logging
    LOG_LEVEL: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
