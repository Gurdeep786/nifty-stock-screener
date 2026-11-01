import pytest
import pandas as pd
from datetime import date, timedelta
from fastapi.testclient import TestClient
from app.main import app
from app.api.deps import get_db
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.services.calculation_service import CalculationService
from app.services.discovery_service import DiscoveryService


@pytest.fixture
def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def populated_db(db_session):
    # Setup test stock RELIANCE with 60 days of data
    stock_repo = StockRepository(db_session)
    stock_repo.sync_universe([{"symbol": "RELIANCE", "company_name": "Reliance Industries", "exchange": "NSE"}])

    price_repo = PriceRepository(db_session)
    base_date = date(2024, 1, 1)
    records = []
    p = 2500.0
    for i in range(60):
        d = base_date + timedelta(days=i)
        o = p + 2.0
        h = o + 25.0
        l = o - 10.0
        c = o + 20.0
        v = 1_000_000
        records.append({
            "Date": d, "Open": o, "High": h, "Low": l, "Close": c, "Adj_Close": c,
            "Volume": v, "Traded_Value": c * v, "Quality_Status": "CLEAN"
        })
        p = c
    price_repo.save_prices("RELIANCE", pd.DataFrame(records))

    calc = CalculationService(db_session)
    calc.calculate_for_symbol("RELIANCE")

    discovery = DiscoveryService(db_session)
    discovery.run_discovery_scan("SWING")

    return "RELIANCE"


def test_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "UP"


def test_universe_api(client, populated_db):
    res = client.get("/api/v1/technical/universe")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] >= 1
    assert any(s["symbol"] == "RELIANCE" for s in data["stocks"])


def test_config_api_get_and_put(client):
    # GET config
    get_res = client.get("/api/v1/technical/config")
    assert get_res.status_code == 200
    cfg = get_res.json()
    assert "weights" in cfg
    assert "thresholds" in cfg

    # PUT config
    put_res = client.put("/api/v1/technical/config", json={
        "weights": {"trend": 0.30, "momentum": 0.20, "volume": 0.20, "liquidity": 0.10, "breakout": 0.10, "volatility_suitability": 0.10},
        "thresholds": {"min_turnover_cr": 2.5}
    })
    assert put_res.status_code == 200
    updated = put_res.json()
    assert updated["thresholds"]["min_turnover_cr"] == 2.5


def test_strategies_api(client):
    res = client.get("/api/v1/technical/strategies")
    assert res.status_code == 200
    assert len(res.json()) >= 1


def test_indicators_api(client, populated_db):
    res = client.get("/api/v1/technical/indicators/RELIANCE")
    assert res.status_code == 200
    data = res.json()
    assert data["symbol"] == "RELIANCE"
    assert data["rsi_14"] is not None
    assert data["ema_20"] is not None


def test_indicators_api_404_invalid_symbol(client):
    res = client.get("/api/v1/technical/indicators/NONEXISTENT")
    assert res.status_code == 404


def test_volume_and_liquidity_api(client, populated_db):
    v_res = client.get("/api/v1/technical/volume/RELIANCE")
    assert v_res.status_code == 200
    assert v_res.json()["rvol_20"] is not None

    l_res = client.get("/api/v1/technical/liquidity/RELIANCE")
    assert l_res.status_code == 200
    assert l_res.json()["liquidity_tier"] is not None


def test_trend_and_breakout_api(client, populated_db):
    t_res = client.get("/api/v1/technical/trend/RELIANCE")
    assert t_res.status_code == 200
    assert "trend_state" in t_res.json()

    b_res = client.get("/api/v1/technical/breakouts/RELIANCE")
    assert b_res.status_code == 200
    assert "breakout_state" in b_res.json()


def test_discovery_and_explanation_api(client, populated_db):
    d_res = client.get("/api/v1/technical/discovery")
    assert d_res.status_code == 200
    data = d_res.json()
    assert data["total"] >= 1

    e_res = client.get("/api/v1/technical/stock/RELIANCE/explanation")
    assert e_res.status_code == 200
    exp = e_res.json()
    assert exp["symbol"] == "RELIANCE"
    assert len(exp["positive_factors"]) >= 1

