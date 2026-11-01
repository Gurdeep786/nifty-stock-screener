from typing import List, Dict, Any, Optional
from datetime import date
from sqlalchemy.orm import Session
from app.news.models import GlobalEvent

CORE_GLOBAL_EVENTS = [
    {
        "event_code": "CRUDE_OIL_OPEC_VOLATILITY",
        "title": "Global Crude Oil & OPEC+ Supply Restrictions",
        "category": "CRUDE_OIL",
        "event_date": date.today(),
        "what_happened": "OPEC+ members maintained voluntary crude output reductions while geopolitical tensions elevated Red Sea and Persian Gulf shipping risk premiums, maintaining Brent crude elevated.",
        "why_it_matters": "India imports over 85% of its crude oil requirements; elevated international crude expands the trade deficit, pressures the Indian Rupee (INR), and compresses downstream refining/marketing margins.",
        "affected_sectors": [
            {"sector": "Oil & Gas (Upstream)", "impact": "POSITIVE", "reason": "Higher crude oil realizations per barrel"},
            {"sector": "Oil & Gas (OMCs)", "impact": "NEGATIVE", "reason": "Marketing margin compression on regulated pump fuels"},
            {"sector": "Aviation", "impact": "NEGATIVE", "reason": "ATF constitutes 35-40% of airline operating expenditure"},
            {"sector": "Paints & Specialty Chemicals", "impact": "NEGATIVE", "reason": "Petrochemical solvents and monomers input cost inflation"}
        ],
        "affected_companies": [
            {"symbol": "ONGC", "impact": "POSITIVE", "reason": "Higher upstream realization on crude production"},
            {"symbol": "BPCL", "impact": "NEGATIVE", "reason": "Lower marketing margins on diesel and petrol"},
            {"symbol": "INDIGO", "impact": "NEGATIVE", "reason": "ATF cost spike dampening operating margins"},
            {"symbol": "ASIANPAINT", "impact": "NEGATIVE", "reason": "Solvent and raw material inflation pressuring gross margin"}
        ],
        "impact_direction": "MIXED",
        "impact_horizon": "SHORT_TERM",
        "evidence": "Historical elasticity demonstrates a $10/bbl rise in Brent inflates Indian retail inflation by 25-30 bps and widens current account deficit by 0.5% of GDP.",
        "uncertainties": "Non-OPEC production increases (US shale, Guyana), global demand slowdown from China, or unforeseen geopolitical de-escalation.",
        "source_references": [
            {"source": "International Energy Agency (IEA)", "url": "https://www.iea.org/oil-market-report"},
            {"source": "Ministry of Petroleum & Natural Gas, India", "url": "https://mopng.gov.in"}
        ]
    },
    {
        "event_code": "US_FED_INTEREST_RATE_TRAJECTORY",
        "title": "US Federal Reserve Monetary Policy & Treasury Yield Trajectory",
        "category": "US_ECONOMY",
        "event_date": date.today(),
        "what_happened": "The US Federal Reserve evaluates persistent core PCE inflation and robust labor market data, keeping US 10-year Treasury yields elevated above 4.20%.",
        "why_it_matters": "Higher US interest rates strengthen the US Dollar (DXY), trigger foreign portfolio investor (FPI) equity outflows from emerging markets, and restrain US enterprise IT discretionary budgets.",
        "affected_sectors": [
            {"sector": "Information Technology", "impact": "NEGATIVE", "reason": "US enterprise clients defer discretionary digital transformation and cloud budgets"},
            {"sector": "Banking & Financials", "impact": "MIXED", "reason": "FPI equity outflow volatility offset by robust domestic retail credit demand"},
            {"sector": "Export Pharma", "impact": "POSITIVE", "reason": "USD strength against INR improves rupee realizations for US FDA generic exporters"}
        ],
        "affected_companies": [
            {"symbol": "TCS", "impact": "NEGATIVE", "reason": "High exposure to North American BFSI discretionary tech deals"},
            {"symbol": "INFY", "impact": "NEGATIVE", "reason": "Lengthened decision-making cycles on large client transformation programs"},
            {"symbol": "SUNPHARMA", "impact": "POSITIVE", "reason": "USD realization tailwind on US specialty pharmaceuticals portfolio"}
        ],
        "impact_direction": "MIXED",
        "impact_horizon": "SHORT_TERM",
        "evidence": "Historical FPI net flow correlations show foreign institutional selling during sharp US Dollar index (DXY) rallies.",
        "uncertainties": "Sudden US employment softening or faster-than-anticipated core inflation deceleration triggering aggressive Fed rate cuts.",
        "source_references": [
            {"source": "Federal Open Market Committee (FOMC)", "url": "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"}
        ]
    },
    {
        "event_code": "CHINA_ECONOMIC_STIMULUS_METALS",
        "title": "China Fiscal Stimulus & Industrial Demand Revival",
        "category": "CHINA",
        "event_date": date.today(),
        "what_happened": "People's Bank of China and Ministry of Finance announced multi-trillion Yuan liquidity injections and property completion subsidies to stabilize industrial growth.",
        "why_it_matters": "China accounts for over 50% of global base metal and steel consumption; domestic Chinese revival halts cheap steel dumping across Southeast Asia and supports LME base metal prices.",
        "affected_sectors": [
            {"sector": "Metals & Mining", "impact": "POSITIVE", "reason": "LME base metal price support, improved hot-rolled coil (HRC) realizations, reduced dumping"},
            {"sector": "Capital Goods", "impact": "NEUTRAL", "reason": "Slight input cost increase offset by broader Asian demand expansion"}
        ],
        "affected_companies": [
            {"symbol": "TATASTEEL", "impact": "POSITIVE", "reason": "Domestic steel price stabilization and export competitiveness restoration"},
            {"symbol": "HINDALCO", "impact": "POSITIVE", "reason": "Novelis beverage can demand resilience and LME aluminium price floor"}
        ],
        "impact_direction": "POSITIVE",
        "impact_horizon": "SHORT_TERM",
        "evidence": "Shanghai Futures Exchange rebar inventory drawdowns and London Metal Exchange cash contract price firming.",
        "uncertainties": "Weak local Chinese government debt absorption or continued domestic commercial real estate insolvency.",
        "source_references": [
            {"source": "National Bureau of Statistics China", "url": "http://www.stats.gov.cn/english/"}
        ]
    },
    {
        "event_code": "INDIAN_GOVT_CAPEX_INFRASTRUCTURE",
        "title": "Government of India Record Capital Expenditure & Infra Pipeline",
        "category": "INDIAN_ECONOMY",
        "event_date": date.today(),
        "what_happened": "Union Budget maintains record capital expenditure allocation of over ₹11 lakh crore directed toward railways, dedicated freight corridors, highways, and energy transmission.",
        "why_it_matters": "Public capex acts as the core growth multiplier for domestic industrial manufacturing, creating a multi-year order backlog for heavy engineering, EPC, and core building materials.",
        "affected_sectors": [
            {"sector": "Capital Goods & EPC", "impact": "POSITIVE", "reason": "Order book accretion and multi-year project execution visibility"},
            {"sector": "Cement & Building Materials", "impact": "POSITIVE", "reason": "Bulk institutional dispatches and higher capacity utilization"},
            {"sector": "Banking (Corporate Credit)", "impact": "POSITIVE", "reason": "Commercial credit line drawdowns and project loan growth"}
        ],
        "affected_companies": [
            {"symbol": "LT", "impact": "POSITIVE", "reason": "Primary EPC contractor across high-speed rail, metro, and energy transmission"},
            {"symbol": "ULTRACEMCO", "impact": "POSITIVE", "reason": "India's largest cement producer capturing institutional infrastructure demand"},
            {"symbol": "SBIN", "impact": "POSITIVE", "reason": "Dominant public sector lender financing national infrastructure consortiums"}
        ],
        "impact_direction": "VERY_POSITIVE",
        "impact_horizon": "LONG_TERM",
        "evidence": "National Infrastructure Pipeline project tracker reports over 80% active execution rate across key highway and railway corridors.",
        "uncertainties": "Private sector capex reluctance or state government budgetary fiscal deficit constraints.",
        "source_references": [
            {"source": "Ministry of Finance, Government of India", "url": "https://www.indiabudget.gov.in"}
        ]
    }
]


class GlobalEventService:
    @classmethod
    def seed_or_update_global_events(cls, db: Session) -> List[GlobalEvent]:
        """Seeds the standard macro intelligence events into the database if not present."""
        saved_events = []
        for evt_data in CORE_GLOBAL_EVENTS:
            existing = db.query(GlobalEvent).filter(GlobalEvent.event_code == evt_data["event_code"]).first()
            if existing:
                for k, v in evt_data.items():
                    setattr(existing, k, v)
                saved_events.append(existing)
            else:
                new_evt = GlobalEvent(**evt_data)
                db.add(new_evt)
                saved_events.append(new_evt)
        db.commit()
        return saved_events

    @classmethod
    def get_all_global_events(cls, db: Session) -> List[GlobalEvent]:
        """Retrieves all global events ordered by date."""
        return db.query(GlobalEvent).order_by(GlobalEvent.event_date.desc()).all()

