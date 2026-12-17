# NIFTY 500 AI-Powered Stock Research & Discovery Platform

An enterprise quantitative stock research & swing screener for Indian equities (NSE / NIFTY 500). Built with **Java 21**, **Spring Boot 3.2.4**, **Spring Data JPA**, **H2 / PostgreSQL**, **React 18**, **Material UI (MUI)**, **Material React Table**, **ExcelJS**, and **Recharts**.

---

## 1. System Architecture

```
nifty-stock-screener/
├── backend/
│   ├── pom.xml                                  # Maven build (Java 21 + Spring Boot 3.2.4)
│   ├── run-dev.ps1                              # Offline/fast dev runner (port 8081)
│   └── src/main/
│       ├── java/com/nifty/screener/
│       │   ├── NiftyScreenerApplication.java    # Spring Boot entrypoint
│       │   ├── config/                          # SecurityConfig & WebConfig (CORS)
│       │   ├── controller/                      # CustomScanController, TechnicalCompatController, JPA REST controllers
│       │   ├── dto/                             # CustomScanDto (Scan request/response/candles)
│       │   ├── models/                          # Stock, Indicator, VolumeLiquidity, BreakoutStatus, Fundamental, News, Ownership
│       │   ├── repository/                      # Spring Data JPA repositories
│       │   └── service/                         # CustomScanService (Yahoo Finance .NS OHLCV, RS, VCP, Signals)
│       └── resources/
│           ├── application.properties           # Base configuration (dev profile default)
│           ├── application-dev.properties       # Dev profile (port 8081 + H2 in-memory DB)
│           ├── application-uat.properties       # UAT profile (port 8082 + PostgreSQL)
│           └── application-prod.properties      # Prod profile (port 8080 + PostgreSQL)
├── frontend/
│   ├── .env.dev / .env.uat / .env.prod          # Environment API URLs
│   ├── vite.config.js                           # Vite dev server (port 5173, /api proxy -> 8081)
│   └── src/
│       ├── theme.js                             # Enterprise Tactical Dark Theme
│       ├── components/                          # Navbar, VolumeCandleChart (OHLC + RVOL Width + Purple Dots), Badges
│       ├── pages/                               # CustomScanPage (MaterialReactTable + Scan Rules), Overview, Detail, etc.
│       ├── utils/excelExport.js                 # Styled .xlsx workbook export matching screen UI
│       └── api/client.js                        # Axios clients wired to VITE_API_BASE_URL
└── docker-compose.yml                           # Optional PostgreSQL 16 container
```

---

## 2. Quickstart

### Prerequisites
- **Java 21** (JDK 21+) & **Apache Maven 3.9+**
- **Node.js 18+** & **npm**

### Step 1: Launch Java Spring Boot Backend (`port 8081`)
```powershell
cd backend
.\run-dev.ps1
# Or: mvn spring-boot:run
```
- Health check: `http://localhost:8081/actuator/health`

### Step 2: Launch React Frontend (`port 5173`)
```powershell
cd frontend
npm run dev
```
- Dashboard URL: `http://127.0.0.1:5173/`

---

## 3. Core Screener Capabilities
- **100% Free Live NSE Data in Java:** `CustomScanService` fetches 1-year `.NS` OHLCV and `^NSEMDCP50` index bars concurrently via Java `HttpClient`.
- **Multi-Factor Parameters & Scan Rules Playbooks:** Price/liquidity filters, 1M/3M/4M momentum & pullback limits, 10/20 SMA & 21/50/200 EMA alignment, RS percentile (1–99), VCP contraction, Purple Dots (`>=5%` & `>=5L` vol), and 8 pattern triggers.
- **Volume Candles Chart (`VolumeCandleChart`):** OHLC candlesticks whose body width scales with relative volume (`RVOL`), Purple Dot highlights, moving averages, and green/red volume bars.
- **Styled Excel (`.xlsx`) Export:** Downloads formatted workbooks preserving dark colors, conditional cell badges, frozen headers, and filters.
