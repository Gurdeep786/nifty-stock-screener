import sys
import os

# Add backend directory to sys.path
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.core.database import SessionLocal, init_db
from app.services.universe_service import UniverseService
from app.services.ingestion_service import IngestionService
from app.services.calculation_service import CalculationService
from app.services.discovery_service import DiscoveryService
from app.core.logging import logger


def run_initial_seed(num_stocks: int = 15):
    logger.info("Initializing schema...")
    init_db()
    db = SessionLocal()
    try:
        # 1. Sync universe
        logger.info("1. Synchronizing NIFTY 500 Universe...")
        univ_service = UniverseService(db)
        univ_stats = univ_service.sync_nifty500_universe()
        logger.info(f"Universe sync completed: {univ_stats}")

        # 2. Ingest historical prices
        logger.info(f"2. Ingesting historical prices for top {num_stocks} stocks...")
        ingestion_service = IngestionService(db)
        ingest_stats = ingestion_service.ingest_universe_history(max_stocks=num_stocks, period="1y")
        logger.info(f"Ingestion completed: {ingest_stats}")

        # 3. Calculate indicators, volume & liquidity
        logger.info("3. Calculating technical indicators, volume baselines & liquidity...")
        calc_service = CalculationService(db)
        calc_stats = calc_service.calculate_universe(max_stocks=num_stocks)
        logger.info(f"Calculations completed: {calc_stats}")

        # 4. Run discovery scan
        logger.info("4. Running discovery screening scan...")
        discovery_service = DiscoveryService(db)
        scan_stats = discovery_service.run_discovery_scan(strategy_name="SWING")
        logger.info(f"Discovery scan completed: {scan_stats}")

        print("\n=======================================================")
        print("SEED COMPLETED SUCCESSFULLY!")
        print(f"Total Scanned: {scan_stats['total_scanned']}")
        print(f"Total Selected: {scan_stats['total_selected']}")
        print(f"Total Rejected: {scan_stats['total_rejected']}")
        print("Top Candidates:")
        for cand in scan_stats["top_candidates"]:
            print(f"  #{cand['rank']} {cand['symbol']} - Score: {cand['score']} ({cand['category']})")
        print("=======================================================\n")

    finally:
        db.close()


if __name__ == "__main__":
    run_initial_seed(num_stocks=15)

