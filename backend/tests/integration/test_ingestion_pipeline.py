import pytest
import pandas as pd
from unittest.mock import MagicMock
from app.repositories.stock_repo import StockRepository
from app.services.ingestion_service import IngestionService
from app.providers.base import BaseMarketDataProvider
from app.models.price import DataIngestionLog


class MockDataProvider(BaseMarketDataProvider):
    def __init__(self, sample_df: pd.DataFrame):
        self.sample_df = sample_df

    def get_universe(self, index_name="NIFTY 500"):
        return [{"symbol": "TCS", "company_name": "Tata Consultancy Services Ltd."}]

    def get_historical_ohlcv(self, symbol, start_date=None, end_date=None, period="2y"):
        return self.sample_df.copy()

    def validate_symbol(self, symbol: str) -> bool:
        return True


def test_ingestion_service_e2e(db_session, synthetic_ohlcv_data):
    stock_repo = StockRepository(db_session)
    stock_repo.sync_universe([{"symbol": "TCS", "company_name": "TCS", "exchange": "NSE"}])

    df = pd.DataFrame(synthetic_ohlcv_data)
    mock_provider = MockDataProvider(df)

    service = IngestionService(db_session, market_data_provider=mock_provider)
    result = service.ingest_stock_history("TCS")

    assert result["status"] == "SUCCESS"
    assert result["inserted"] == 30
    assert result["validation"]["clean_rows"] == 30

    # Ingest universe
    batch_result = service.ingest_universe_history()
    assert batch_result["status"] == "SUCCESS"
    assert batch_result["symbols_processed"] == 1

    # Check ingestion log was created
    log = db_session.query(DataIngestionLog).first()
    assert log is not None
    assert log.job_type == "PRICE_SYNC"
    assert log.status == "SUCCESS"

