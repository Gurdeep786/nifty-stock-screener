import os
import sys

TEST_DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "test_screener.db"))
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH}"

import pytest
from datetime import date, timedelta
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Ensure backend directory is in sys.path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.core.database import Base
import app.models  # noqa


@pytest.fixture(scope="function")
def test_engine():
    engine = create_engine(
        f"sqlite:///{TEST_DB_PATH}",
        connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    if os.path.exists(TEST_DB_PATH):
        try:
            os.remove(TEST_DB_PATH)
        except Exception:
            pass


@pytest.fixture(scope="function")
def db_session(test_engine):
    Session = sessionmaker(bind=test_engine)
    session = Session()
    yield session
    session.close()


@pytest.fixture
def sample_constituents():
    return [
        {
            "symbol": "RELIANCE",
            "company_name": "Reliance Industries Ltd.",
            "isin": "INE002A01018",
            "sector": "Oil Gas & Consumable Fuels",
            "industry": "Refineries",
            "exchange": "NSE"
        },
        {
            "symbol": "TCS",
            "company_name": "Tata Consultancy Services Ltd.",
            "isin": "INE467B01029",
            "sector": "Information Technology",
            "industry": "IT Services",
            "exchange": "NSE"
        },
        {
            "symbol": "INFY",
            "company_name": "Infosys Ltd.",
            "isin": "INE009A01021",
            "sector": "Information Technology",
            "industry": "IT Services",
            "exchange": "NSE"
        }
    ]


@pytest.fixture
def synthetic_ohlcv_data():
    """Generates 30 days of clean synthetic daily OHLCV data."""
    base_date = date(2024, 1, 1)
    records = []
    price = 1000.0
    for i in range(30):
        d = base_date + timedelta(days=i)
        o = round(price + (i * 1.5), 2)
        h = round(o + 15.0, 2)
        l = round(o - 10.0, 2)
        c = round(o + 5.0, 2)
        vol = 100000 + (i * 2000)
        records.append({
            "Date": d,
            "Open": o,
            "High": h,
            "Low": l,
            "Close": c,
            "Adj Close": c,
            "Volume": vol,
            "Traded_Value": c * vol
        })
        price = c
    return records
