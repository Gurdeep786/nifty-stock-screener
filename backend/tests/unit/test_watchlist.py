import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base
from app.api.deps import get_db
from app.main import app


@pytest.fixture
def watchlist_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def test_watchlist_save_list_update_delete(watchlist_client):
    # 1. Initially empty
    res = watchlist_client.get("/api/v1/technical/watchlist")
    assert res.status_code == 200
    assert res.json()["total"] == 0

    # 2. Save scanned stocks
    save_payload = {
        "scan_source": "VCP Breakout",
        "sync_to_google_sheet": False,
        "items": [
            {
                "symbol": "TCS",
                "company_name": "Tata Consultancy Services Ltd.",
                "close": 4125.5,
                "day_change_pct": 2.4,
                "perf_1m_pct": 8.1,
                "rs_score": 88,
                "rvol_30d": 2.1,
                "entry_signals": ["STANDARD_BREAKOUT"],
            },
            {
                "symbol": "INFY",
                "company_name": "Infosys Ltd.",
                "close": 1850.0,
                "day_change_pct": 1.3,
                "rs_score": 82,
            },
        ],
    }
    save_res = watchlist_client.post("/api/v1/technical/watchlist/save", json=save_payload)
    assert save_res.status_code == 200
    data = save_res.json()
    assert data["saved_count"] == 2
    assert data["added_count"] == 2

    # 3. Verify listed
    list_res = watchlist_client.get("/api/v1/technical/watchlist")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 2

    # 4. Update notes
    patch_res = watchlist_client.patch(
        "/api/v1/technical/watchlist/TCS",
        json={"notes": "Entry above 4130 with 3% SL"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["notes"] == "Entry above 4130 with 3% SL"

    # 5. Sheet config update
    cfg_res = watchlist_client.put(
        "/api/v1/technical/watchlist/config/sheet",
        json={
            "sheet_url": "https://docs.google.com/spreadsheets/d/test123",
            "webhook_url": "",
            "auto_sync_enabled": True,
        },
    )
    assert cfg_res.status_code == 200
    assert cfg_res.json()["sheet_url"] == "https://docs.google.com/spreadsheets/d/test123"

    # 6. Delete single item
    del_res = watchlist_client.delete("/api/v1/technical/watchlist/INFY")
    assert del_res.status_code == 200
    assert watchlist_client.get("/api/v1/technical/watchlist").json()["total"] == 1
