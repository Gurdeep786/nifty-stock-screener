# NIFTY 500 AI-Powered Stock Research & Discovery Platform

An autonomous, multi-factor quantitative discovery engine for Indian equities (targeting the NIFTY 500 universe). Built with **FastAPI**, **SQLAlchemy 2**, **Pandas**, **PostgreSQL**, **Material UI (MUI)**, and **Recharts**.

Rather than using manual indicator thresholds (e.g. `RSI < 30`), this system establishes **individual historical baselines** for each stock to identify unusual trading volume, momentum acceleration, trend structure, and breakout dynamics without look-ahead bias.

---

## 1. System Architecture

```
screnner/
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI application entrypoint
│   │   ├── core/                       # Config, PostgreSQL / SQLite engine, logging
│   │   ├── models/                     # 13 SQLAlchemy 2 declarative tables
│   │   ├── schemas/                    # Pydantic v2 schemas
│   │   ├── providers/                  # BaseMarketDataProvider, NSE constituent loader, YFinance
│   │   ├── engine/                     # Indicators, Adaptive Volume, Liquidity, Trend, Breakout
│   │   ├── repositories/               # Stock, Price, Indicator, and Screening repositories
│   │   ├── services/                   # Universe, Ingestion, Calculation, Discovery services
│   │   └── api/v1/                     # Complete REST API route controllers
│   ├── alembic/                        # Database migration scripts
│   ├── tests/                          # 42 Automated unit, integration, and API tests
│   └── seed.py                         # Automated database seeder and scanner
├── frontend/
│   ├── src/
│   │   ├── components/                 # Navbar, ScoreBadge, TrendPill, BreakoutPill
│   │   ├── pages/                      # The 5 Core Discovery Screens
│   │   │   ├── OverviewPage.jsx        # Screen 1: Discovery Intelligence Overview
│   │   │   ├── ScreenerPage.jsx        # Screen 2: Technical Stock Screener
│   │   │   ├── StockDetailPage.jsx     # Screen 3: Individual Stock Analysis & Evidence Tree
│   │   │   ├── VolumeLiquidityPage.jsx # Screen 4: Volume & Liquidity Intelligence
│   │   │   └── StrategyConfigPage.jsx  # Screen 5: Strategy Configuration & Weight Sliders
│   │   └── api/client.js               # Axios & TanStack query client
│   └── package.json
├── docker-compose.yml                  # PostgreSQL 16 container definition
└── pytest.ini                          # Test configuration
```

---

## 2. Key Technical Innovations

1. **Adaptive RVOL Formulation**:
   - Volume baselines (SMA 5, 20, 50, median) **strictly exclude the current observation** $t$.
   - **Synthetic Invariance Guaranteed**: A mid-cap with 50,000 baseline shares trading 100,000 shares receives identical $\text{RVOL} = 2.0$ as a large-cap with 1,000,000 baseline shares trading 2,000,000 shares.
2. **Liquidity Evaluated via Traded Turnover**:
   - Evaluated in **INR Crores** ($\text{Close} \times \text{Volume}$), avoiding the penalization of high-priced stocks.
   - Categorized into `VERY_HIGH` (≥₹100 Cr), `HIGH` (₹25–₹100 Cr), `MODERATE` (₹5–₹25 Cr), `LOW` (₹1–₹5 Cr), and `VERY_LOW` (<₹1 Cr).
3. **Zero Look-Ahead Bias**:
   - 20-day and 50-day resistance/support levels exclude session $t$ ($\text{Resistance}_{20} = \max_{i=1 \dots 20} \text{High}_{t-i}$).
4. **Decoupled Opportunity vs Risk**:
   - Generates independent **Opportunity (0–100)**, **Risk (0–100)**, and **Data Confidence (0–100)** scores.
   - Price overextension (>3 ATRs above EMA 20), high volatility, and low liquidity increase Risk without masking Opportunity.
5. **Explainability Tree**:
   - Quantitative catalyst breakdown for every selected and rejected stock.

---

## 3. Quickstart & Execution Runbook

### Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- (Optional) Docker for PostgreSQL 16 (SQLite fallback is supported automatically)

### Step 1: Start PostgreSQL (Optional Docker)
```bash
docker compose up -d
```

### Step 2: Set up Backend
```bash
# In project root:
.\venv\Scripts\activate

# Run automated database seed (ingests constituents, candles, computes indicators, runs discovery scan):
python backend/seed.py

# Launch FastAPI Backend Server on port 8000:
uvicorn app.main:app --app-dir backend --reload --port 8000
```
*API Swagger Documentation is live at: `http://localhost:8000/docs`*

### Step 3: Launch React Frontend
```bash
cd frontend
npm run dev
```
*The React Dashboard opens at: `http://localhost:5173`*

---

## 4. Running Automated Tests

The test suite runs 42 automated tests with 0 network dependencies (mocked market feeds, synthetic datasets, and causal verification):

```bash
.\venv\Scripts\pytest backend\tests -v
```

### Test Coverage Highlights
- `test_synthetic_stock_a_vs_stock_b_rvol_invariance`: Verifies RVOL invariance across 1M vs 50k share volume stocks.
- `test_volume_baseline_excludes_current_day`: Validates zero look-ahead bias in volume baselines.
- `test_structural_levels_zero_lookahead`: Validates resistance calculation excludes current candle.
- `test_high_price_low_volume_stock_is_liquid`: Proves high-priced stocks with low share count retain liquid status.
- `test_rejection_low_liquidity` & `test_rejection_insufficient_history`: Verifies explicit rejection codes.
- `test_api_endpoints`: Verifies all REST endpoints (Universe, Indicators, Volume, Liquidity, Trend, Breakouts, Discovery, Config, Explanations).

---

## 5. API Reference Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/technical/universe` | List all NIFTY 500 stocks with active status |
| `POST` | `/api/v1/technical/universe/sync` | Trigger dynamic constituent update from NSE |
| `GET` | `/api/v1/technical/indicators/{symbol}` | Get full indicators (EMA, RSI, MACD, ADX, ATR, BB) |
| `GET` | `/api/v1/technical/volume/{symbol}` | Get adaptive RVOL baselines & percentiles |
| `GET` | `/api/v1/technical/liquidity/{symbol}` | Get daily turnover in INR Crores & liquidity tier |
| `GET` | `/api/v1/technical/trend/{symbol}` | Multi-factor trend alignment & slope |
| `GET` | `/api/v1/technical/breakouts/{symbol}` | 20d/50d breakout status (zero look-ahead) |
| `GET` | `/api/v1/technical/discovery` | Ranked candidates across all strategies |
| `GET` | `/api/v1/technical/discovery/bullish` | Bullish trend & breakout candidates |
| `GET` | `/api/v1/technical/discovery/bearish` | Bearish trend & breakdown candidates |
| `GET` | `/api/v1/technical/discovery/swing` | Swing-specific ranked opportunities |
| `GET` | `/api/v1/technical/discovery/intraday` | EOD intraday watchlist with clear disclosure |
| `POST` | `/api/v1/technical/discovery/scan` | Trigger immediate discovery screening run |
| `GET` | `/api/v1/technical/strategies` | List active strategies |
| `GET` | `/api/v1/technical/config` | Get scoring weights & thresholds |
| `PUT` | `/api/v1/technical/config` | Update scoring weights without editing source code |
| `GET` | `/api/v1/technical/stock/{symbol}/explanation` | Full selection or rejection explanation tree |
| `GET` | `/api/v1/technical/stock/{symbol}/candles` | OHLCV candles formatted for charts |

