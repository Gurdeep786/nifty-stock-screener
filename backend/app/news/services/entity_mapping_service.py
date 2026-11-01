import re
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.stock import Stock

# Well-known NIFTY 500 company alias dictionary
KNOWN_ENTITIES = [
    {
        "symbol": "RELIANCE",
        "name": "Reliance Industries Limited",
        "aliases": ["reliance", "ril", "jio", "reliance retail", "mukesh ambani"],
        "sector": "Energy",
        "industry": "Oil & Gas Refining & Marketing"
    },
    {
        "symbol": "TCS",
        "name": "Tata Consultancy Services Limited",
        "aliases": ["tcs", "tata consultancy", "tata consultancy services"],
        "sector": "Information Technology",
        "industry": "IT Services & Consulting"
    },
    {
        "symbol": "INFY",
        "name": "Infosys Limited",
        "aliases": ["infosys", "infy", "salil parekh"],
        "sector": "Information Technology",
        "industry": "IT Services & Consulting"
    },
    {
        "symbol": "HDFCBANK",
        "name": "HDFC Bank Limited",
        "aliases": ["hdfc bank", "hdfc", "sashidhar jagdishan"],
        "sector": "Financials",
        "industry": "Private Sector Banking"
    },
    {
        "symbol": "ICICIBANK",
        "name": "ICICI Bank Limited",
        "aliases": ["icici bank", "icici", "sandeep bakhshi"],
        "sector": "Financials",
        "industry": "Private Sector Banking"
    },
    {
        "symbol": "SBIN",
        "name": "State Bank of India",
        "aliases": ["sbi", "state bank of india", "state bank"],
        "sector": "Financials",
        "industry": "Public Sector Banking"
    },
    {
        "symbol": "TATAMOTORS",
        "name": "Tata Motors Limited",
        "aliases": ["tata motors", "jaguar land rover", "jlr", "ta mo"],
        "sector": "Automobile",
        "industry": "Commercial & Passenger Vehicles"
    },
    {
        "symbol": "ITC",
        "name": "ITC Limited",
        "aliases": ["itc", "itc limited", "sanjiv puri"],
        "sector": "Consumer Goods",
        "industry": "FMCG - Cigarettes & Foods"
    },
    {
        "symbol": "LT",
        "name": "Larsen & Toubro Limited",
        "aliases": ["l&t", "larsen & toubro", "larsen and toubro", "larsen"],
        "sector": "Capital Goods",
        "industry": "Engineering & Construction"
    },
    {
        "symbol": "BHARTIARTL",
        "name": "Bharti Airtel Limited",
        "aliases": ["bharti airtel", "airtel", "sunil mittal"],
        "sector": "Telecommunications",
        "industry": "Telecom Services"
    },
    {
        "symbol": "ONGC",
        "name": "Oil and Natural Gas Corporation Limited",
        "aliases": ["ongc", "oil and natural gas corporation"],
        "sector": "Energy",
        "industry": "Oil & Gas Exploration & Production"
    },
    {
        "symbol": "BPCL",
        "name": "Bharat Petroleum Corporation Limited",
        "aliases": ["bpcl", "bharat petroleum"],
        "sector": "Energy",
        "industry": "Refining & Petroleum Marketing"
    },
    {
        "symbol": "IOC",
        "name": "Indian Oil Corporation Limited",
        "aliases": ["ioc", "indian oil", "indian oil corporation"],
        "sector": "Energy",
        "industry": "Refining & Petroleum Marketing"
    },
    {
        "symbol": "INDIGO",
        "name": "InterGlobe Aviation Limited",
        "aliases": ["indigo", "interglobe aviation", "interglobe"],
        "sector": "Consumer Services",
        "industry": "Aviation"
    },
    {
        "symbol": "ASIANPAINT",
        "name": "Asian Paints Limited",
        "aliases": ["asian paints", "asian paint"],
        "sector": "Consumer Goods",
        "industry": "Paints & Varnishes"
    },
    {
        "symbol": "ULTRACEMCO",
        "name": "UltraTech Cement Limited",
        "aliases": ["ultratech cement", "ultratech", "aditya birla cement"],
        "sector": "Materials",
        "industry": "Cement & Building Materials"
    },
    {
        "symbol": "TATASTEEL",
        "name": "Tata Steel Limited",
        "aliases": ["tata steel", "tata iron and steel"],
        "sector": "Metals & Mining",
        "industry": "Steel Manufacturing"
    },
    {
        "symbol": "HINDALCO",
        "name": "Hindalco Industries Limited",
        "aliases": ["hindalco", "novelis"],
        "sector": "Metals & Mining",
        "industry": "Aluminium & Copper"
    },
    {
        "symbol": "SUNPHARMA",
        "name": "Sun Pharmaceutical Industries Limited",
        "aliases": ["sun pharma", "sun pharmaceutical"],
        "sector": "Healthcare",
        "industry": "Pharmaceuticals"
    },
    {
        "symbol": "MARUTI",
        "name": "Maruti Suzuki India Limited",
        "aliases": ["maruti", "maruti suzuki"],
        "sector": "Automobile",
        "industry": "Passenger Cars & Utility Vehicles"
    }
]


class EntityRecognitionAndMappingService:
    @classmethod
    def find_mentioned_entities(cls, text: str, db: Optional[Session] = None) -> List[Dict[str, Any]]:
        """Scans headline and content to identify explicitly mentioned NIFTY 500 stocks."""
        lower_text = f" {text.lower()} "
        found_entities = []
        found_symbols = set()

        for entity in KNOWN_ENTITIES:
            matched = False
            for alias in entity["aliases"]:
                # Match whole words to avoid partial false positives
                pattern = r"\b" + re.escape(alias) + r"\b"
                if re.search(pattern, lower_text):
                    matched = True
                    break
            
            if matched and entity["symbol"] not in found_symbols:
                found_symbols.add(entity["symbol"])
                found_entities.append(entity)

        # Fallback to DB stocks if provided
        if db and len(found_entities) < 2:
            try:
                db_stocks = db.query(Stock).filter(Stock.is_active == True).limit(500).all()
                for s in db_stocks:
                    if s.symbol in found_symbols:
                        continue
                    sym_pattern = r"\b" + re.escape(s.symbol.lower()) + r"\b"
                    name_pattern = r"\b" + re.escape(s.company_name.lower()) + r"\b"
                    if re.search(sym_pattern, lower_text) or re.search(name_pattern, lower_text):
                        found_symbols.add(s.symbol)
                        found_entities.append({
                            "symbol": s.symbol,
                            "name": s.company_name,
                            "sector": s.sector.name if s.sector else "General",
                            "industry": "Diversified"
                        })
            except Exception:
                pass

        return found_entities

    @classmethod
    def map_macro_transmission(cls, category: str, headline: str, sentiment: str) -> List[Dict[str, Any]]:
        """
        Applies multi-tier economic transmission logic to map indirect beneficiaries,
        suppliers, customers, and negatively affected companies based on macro catalysts.
        """
        mappings = []
        lower_text = headline.lower()

        # 1. Crude Oil & Energy Price Movements
        if "crude" in lower_text or "oil price" in lower_text or "brent" in lower_text or "opec" in lower_text:
            is_crude_rising = any(w in lower_text for w in ["rise", "surge", "spike", "jump", "high", "gain", "climbs"])
            is_crude_falling = any(w in lower_text for w in ["drop", "fall", "slump", "slide", "declines", "tumble", "plunge"])

            if is_crude_rising or (sentiment == "NEGATIVE" and not is_crude_falling):
                # Crude Surge Scenario:
                # Upstream E&P: Beneficiary
                mappings.append({
                    "symbol": "ONGC",
                    "company_name": "Oil and Natural Gas Corporation",
                    "relationship_type": "BENEFICIARY",
                    "impact_direction": "POSITIVE",
                    "impact_magnitude": 75.0,
                    "confidence": 85.0,
                    "transmission_channel": "Direct Crude Realization",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "Elevated Brent crude increases per-barrel net realization and upstream operating cash flow."
                })
                # OMCs: Affected Negatively (Margin squeeze)
                mappings.append({
                    "symbol": "BPCL",
                    "company_name": "Bharat Petroleum Corporation",
                    "relationship_type": "AFFECTED",
                    "impact_direction": "NEGATIVE",
                    "impact_magnitude": 70.0,
                    "confidence": 85.0,
                    "transmission_channel": "Auto-Fuel Marketing Margin Compression",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "Higher crude import costs depress retail petrol and diesel marketing spreads unless pump prices are revised."
                })
                # Aviation: Affected Negatively (Fuel is 40% of OpEx)
                mappings.append({
                    "symbol": "INDIGO",
                    "company_name": "InterGlobe Aviation",
                    "relationship_type": "AFFECTED",
                    "impact_direction": "NEGATIVE",
                    "impact_magnitude": 75.0,
                    "confidence": 90.0,
                    "transmission_channel": "Aviation Turbine Fuel (ATF) Inflation",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "ATF accounts for approximately 40% of airline operating costs; sudden spikes compress EBITDAR margins."
                })
                # Paints: Affected Negatively (Solvents & Titanium Dioxide raw materials)
                mappings.append({
                    "symbol": "ASIANPAINT",
                    "company_name": "Asian Paints",
                    "relationship_type": "AFFECTED",
                    "impact_direction": "NEGATIVE",
                    "impact_magnitude": 65.0,
                    "confidence": 80.0,
                    "transmission_channel": "Petrochemical Raw Material Inflation",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "Crude oil derivatives and petrochemical solvents constitute over 50% of paint manufacturing input costs."
                })
            elif is_crude_falling or sentiment == "POSITIVE":
                # Crude Drop Scenario: Inverted effects
                mappings.append({
                    "symbol": "INDIGO",
                    "company_name": "InterGlobe Aviation",
                    "relationship_type": "BENEFICIARY",
                    "impact_direction": "POSITIVE",
                    "impact_magnitude": 80.0,
                    "confidence": 90.0,
                    "transmission_channel": "ATF Cost Relief",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "Cooling crude prices lower fuel expense, directly expanding operating profit margins."
                })
                mappings.append({
                    "symbol": "ASIANPAINT",
                    "company_name": "Asian Paints",
                    "relationship_type": "BENEFICIARY",
                    "impact_direction": "POSITIVE",
                    "impact_magnitude": 70.0,
                    "confidence": 85.0,
                    "transmission_channel": "Gross Margin Expansion",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "Cheaper raw material monomer and solvent procurement supports gross margin expansion."
                })
                mappings.append({
                    "symbol": "ONGC",
                    "company_name": "Oil and Natural Gas Corporation",
                    "relationship_type": "AFFECTED",
                    "impact_direction": "NEGATIVE",
                    "impact_magnitude": 65.0,
                    "confidence": 85.0,
                    "transmission_channel": "Lower Upstream Realization",
                    "expected_duration": "SHORT_TERM",
                    "reasoning": "Lower realized prices per barrel compress upstream exploration and production revenue."
                })

        # 2. Infrastructure Capex / Government Budget Spending
        if any(w in lower_text for w in ["infrastructure", "infra spend", "railway capex", "highway", "national infra pipeline"]):
            mappings.append({
                "symbol": "LT",
                "company_name": "Larsen & Toubro",
                "relationship_type": "BENEFICIARY",
                "impact_direction": "POSITIVE",
                "impact_magnitude": 85.0,
                "confidence": 90.0,
                "transmission_channel": "EPC Order Inflow Accretion",
                "expected_duration": "LONG_TERM",
                "reasoning": "Dominant market share in government infrastructure and transportation engineering EPC projects."
            })
            mappings.append({
                "symbol": "ULTRACEMCO",
                "company_name": "UltraTech Cement",
                "relationship_type": "BENEFICIARY",
                "impact_direction": "POSITIVE",
                "impact_magnitude": 75.0,
                "confidence": 85.0,
                "transmission_channel": "Institutional Cement Demand",
                "expected_duration": "SHORT_TERM",
                "reasoning": "Accelerated public road and civil construction drives bulk cement dispatches and capacity absorption."
            })
            mappings.append({
                "symbol": "TATASTEEL",
                "company_name": "Tata Steel",
                "relationship_type": "BENEFICIARY",
                "impact_direction": "POSITIVE",
                "impact_magnitude": 70.0,
                "confidence": 80.0,
                "transmission_channel": "Long Products & Rebar Consumption",
                "expected_duration": "SHORT_TERM",
                "reasoning": "Civil infrastructure contracts drive domestic demand for structural rebar and steel components."
            })

        # 3. US Federal Reserve & Global Tech Spending
        if any(w in lower_text for w in ["federal reserve", "fed rate", "us tech spend", "nasdaq", "us inflation"]):
            is_hawkish = any(w in lower_text for w in ["hike", "hawkish", "delays cut", "sticky inflation", "yields rise"])
            dir_impact = "NEGATIVE" if is_hawkish else "POSITIVE"
            mag = 70.0 if is_hawkish else 65.0
            mappings.append({
                "symbol": "TCS",
                "company_name": "Tata Consultancy Services",
                "relationship_type": "AFFECTED",
                "impact_direction": dir_impact,
                "impact_magnitude": mag,
                "confidence": 85.0,
                "transmission_channel": "US Client Discretionary IT Budget",
                "expected_duration": "SHORT_TERM",
                "reasoning": "Over 50% of revenue originates in North America; macro monetary conditions dictate BFSI tech discretionary expenditure."
            })
            mappings.append({
                "symbol": "INFY",
                "company_name": "Infosys",
                "relationship_type": "AFFECTED",
                "impact_direction": dir_impact,
                "impact_magnitude": mag,
                "confidence": 85.0,
                "transmission_channel": "Cloud & Digital Transformation Spend",
                "expected_duration": "SHORT_TERM",
                "reasoning": "High exposure to US enterprise spending cycles and North American BFSI deal ramp-ups."
            })

        # 4. China Industrial Stimulus & Global Metal Demand
        if "china" in lower_text and any(w in lower_text for w in ["stimulus", "manufacturing", "steel", "property"]):
            mappings.append({
                "symbol": "TATASTEEL",
                "company_name": "Tata Steel",
                "relationship_type": "BENEFICIARY",
                "impact_direction": "POSITIVE",
                "impact_magnitude": 75.0,
                "confidence": 80.0,
                "transmission_channel": "Global Metal Price Floor & Export Competitiveness",
                "expected_duration": "SHORT_TERM",
                "reasoning": "Chinese stimulus absorbs domestic excess capacity, curtailing cheap steel dumping in Asian export markets."
            })
            mappings.append({
                "symbol": "HINDALCO",
                "company_name": "Hindalco Industries",
                "relationship_type": "BENEFICIARY",
                "impact_direction": "POSITIVE",
                "impact_magnitude": 75.0,
                "confidence": 80.0,
                "transmission_channel": "LME Aluminium & Novelis Demand",
                "expected_duration": "SHORT_TERM",
                "reasoning": "Strengthening Chinese industrial demand supports London Metal Exchange (LME) base metal prices."
            })

        return mappings

    @classmethod
    def generate_all_mappings(
        cls,
        headline: str,
        summary: str,
        category: str,
        sentiment: str,
        db: Optional[Session] = None
    ) -> List[Dict[str, Any]]:
        """
        Combines direct mentioned entities and macro transmission mappings.
        Ensures clear reasoning, impact direction, and confidence levels.
        """
        combined_text = f"{headline} {summary}"
        all_mappings = []
        mapped_symbols = set()

        # 1. Direct Mentions (Primary Subjects)
        direct_entities = cls.find_mentioned_entities(combined_text, db=db)
        for ent in direct_entities:
            symbol = ent["symbol"]
            impact_dir = "VERY_POSITIVE" if sentiment == "POSITIVE" else ("VERY_NEGATIVE" if sentiment == "NEGATIVE" else "NEUTRAL")
            if sentiment == "MIXED":
                impact_dir = "UNCERTAIN"

            all_mappings.append({
                "symbol": symbol,
                "company_name": ent["name"],
                "relationship_type": "PRIMARY_SUBJECT",
                "impact_direction": impact_dir,
                "impact_magnitude": 80.0,
                "confidence": 92.0,
                "transmission_channel": "Direct Corporate Event",
                "expected_duration": "IMMEDIATE",
                "reasoning": f"Primary subject of corporate announcement / report regarding: {headline[:80]}."
            })
            mapped_symbols.add(symbol)

        # 2. Macro Transmission Chain Reactions
        macro_mappings = cls.map_macro_transmission(category, headline, sentiment)
        for m in macro_mappings:
            if m["symbol"] not in mapped_symbols:
                all_mappings.append(m)
                mapped_symbols.add(m["symbol"])

        return all_mappings

