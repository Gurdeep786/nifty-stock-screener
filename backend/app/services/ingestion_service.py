from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.providers.base import BaseMarketDataProvider
from app.providers.yfinance_provider import YFinanceProvider
from app.providers.validator import OHLCVValidator
from app.core.logging import logger


class IngestionService:
    """Orchestrates market data collection, validation, and storage."""

    def __init__(
        self,
        db: Session,
        market_data_provider: Optional[BaseMarketDataProvider] = None
    ):
        self.db = db
        self.stock_repo = StockRepository(db)
        self.price_repo = PriceRepository(db)
        self.provider = market_data_provider or YFinanceProvider()

    def ingest_stock_history(
        self,
        symbol: str,
        period: str = "2y",
        start_date: Optional[str] = None,
        end_date: Optional[str] = None
    ) -> Dict[str, Any]:
        """Downloads, validates, and stores OHLCV data for a single symbol."""
        logger.info(f"Ingesting historical data for {symbol} (period={period})...")
        raw_df = self.provider.get_historical_ohlcv(symbol, start_date=start_date, end_date=end_date, period=period)

        if raw_df.empty:
            logger.warning(f"No market data found for {symbol}.")
            return {
                "symbol": symbol,
                "status": "NO_DATA",
                "inserted": 0,
                "validation": {}
            }

        # Validate OHLCV
        clean_df, metrics = OHLCVValidator.validate_dataframe(raw_df, symbol)

        if clean_df.empty:
            logger.warning(f"All records for {symbol} failed validation rules.")
            return {
                "symbol": symbol,
                "status": "VALIDATION_FAILED",
                "inserted": 0,
                "validation": metrics
            }

        # Store in database with provider source attribution
        provider_source = getattr(self.provider, "name", None) or getattr(self.provider, "provider_name", None) or self.provider.__class__.__name__
        inserted_count = self.price_repo.save_prices(symbol, clean_df, data_source=provider_source)
        logger.info(f"Ingested {inserted_count} new candles for {symbol} (clean={metrics['clean_rows']}).")

        return {
            "symbol": symbol,
            "status": "SUCCESS",
            "inserted": inserted_count,
            "validation": metrics
        }

    def ingest_universe_history(self, max_stocks: Optional[int] = None, period: str = "2y") -> Dict[str, Any]:
        """Ingests historical data for all active stocks in the universe."""
        stocks = self.stock_repo.list_stocks(is_active=True)
        if max_stocks:
            stocks = stocks[:max_stocks]

        total_inserted = 0
        symbols_processed = 0
        successful_symbols = 0
        no_data_symbols = 0
        validation_failed_symbols = 0
        errors = []

        logger.info(f"Starting batch historical ingestion for {len(stocks)} stocks...")
        for stock in stocks:
            symbols_processed += 1
            try:
                res = self.ingest_stock_history(stock.symbol, period=period)
                st = res.get("status")
                if st == "SUCCESS":
                    total_inserted += res["inserted"]
                    successful_symbols += 1
                elif st == "NO_DATA":
                    no_data_symbols += 1
                    errors.append(f"{stock.symbol}: NO_DATA returned by market data provider")
                elif st == "VALIDATION_FAILED":
                    validation_failed_symbols += 1
                    errors.append(f"{stock.symbol}: VALIDATION_FAILED (all candles failed geometric OHLC checks)")
                else:
                    errors.append(f"{stock.symbol}: Unexpected status {st}")
            except Exception as e:
                err_msg = f"Failed to ingest {stock.symbol}: {str(e)}"
                logger.error(err_msg)
                errors.append(err_msg)

        if not errors:
            status = "SUCCESS"
        elif successful_symbols > 0:
            status = "PARTIAL"
        else:
            status = "FAILED"

        self.price_repo.log_ingestion(
            job_type="PRICE_SYNC",
            status=status,
            symbols_processed=symbols_processed,
            records_inserted=total_inserted,
            errors="; ".join(errors) if errors else None
        )

        return {
            "status": status,
            "symbols_processed": symbols_processed,
            "successful_symbols": successful_symbols,
            "no_data_symbols": no_data_symbols,
            "validation_failed_symbols": validation_failed_symbols,
            "records_inserted": total_inserted,
            "errors": errors
        }

