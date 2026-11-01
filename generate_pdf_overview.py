import os
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, KeepTogether
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(NumberedCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Header (on pages after the first)
        if self._pageNumber > 1:
            self.drawString(54, 755, "NIFTY 500 AI-Powered Stock Research Platform — Feature & Value Guide")
            self.setStrokeColor(colors.HexColor("#CBD5E1"))
            self.setLineWidth(0.5)
            self.line(54, 747, 558, 747)
            
        # Footer
        footer_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(558, 35, footer_text)
        self.drawString(54, 35, "CONFIDENTIAL & PROPRIETARY — QUANTITATIVE DECISION SUPPORT SYSTEM")
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(54, 47, 558, 47)
        self.restoreState()


def build_pdf(filename="NIFTY_500_AI_Stock_Research_Platform_Overview.pdf"):
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )
    
    styles = getSampleStyleSheet()
    
    # Custom Palette
    PRIMARY = colors.HexColor("#0F172A")    # Deep slate
    ACCENT = colors.HexColor("#0284C7")     # Blue
    EMERALD = colors.HexColor("#059669")    # Bullish green
    AMBER = colors.HexColor("#D97706")      # Warning/amber
    TEXT = colors.HexColor("#1E293B")       # Dark text
    MUTED = colors.HexColor("#475569")      # Secondary text
    LIGHT_BG = colors.HexColor("#F8FAFC")   # Card background
    BORDER = colors.HexColor("#E2E8F0")     # Light border

    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=PRIMARY,
        spaceAfter=4
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=ACCENT,
        spaceAfter=14
    )
    
    meta_style = ParagraphStyle(
        'DocMeta',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=12,
        textColor=MUTED,
        spaceAfter=14
    )

    h1_style = ParagraphStyle(
        'Heading1_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=17,
        textColor=PRIMARY,
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    )
    
    h2_style = ParagraphStyle(
        'Heading2_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10.5,
        leading=14,
        textColor=ACCENT,
        spaceBefore=8,
        spaceAfter=4,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=TEXT,
        spaceAfter=6
    )

    body_bold = ParagraphStyle(
        'Body_Bold',
        parent=body_style,
        fontName='Helvetica-Bold'
    )

    bullet_style = ParagraphStyle(
        'Bullet_Custom',
        parent=body_style,
        leftIndent=14,
        firstLineIndent=-10,
        spaceAfter=3
    )

    callout_style = ParagraphStyle(
        'Callout_Text',
        parent=body_style,
        fontSize=8.5,
        leading=12,
        textColor=PRIMARY
    )

    story = []

    # Title block
    story.append(Paragraph("NIFTY 500 AI-POWERED STOCK RESEARCH PLATFORM", title_style))
    story.append(Paragraph("Unified Quantitative Discovery, Multimodal Fundamental Engine & Institutional Flow Intelligence", subtitle_style))
    story.append(Paragraph("<b>Target Universe:</b> NIFTY 500 & NSE Listed Equities &nbsp;|&nbsp; <b>Architecture:</b> FastAPI + PostgreSQL + React &nbsp;|&nbsp; <b>Status:</b> Production Ready", meta_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=ACCENT, spaceBefore=0, spaceAfter=12))

    # SECTION 1: HOW THIS PROJECT HELPS
    story.append(Paragraph("1. Executive Summary: How This Platform Helps Investors & Analysts", h1_style))
    story.append(Paragraph(
        "Modern Indian equity research suffers from acute fragmentation. Retail investors and institutional desks are forced to toggle between disjointed chart tools, financial statement portals, corporate filing feeds, and exchange disclosures. This fragmentation leads to cognitive overload, emotional biases, and costly blind spots (such as buying a technical breakout right before an FII institutional exit or ignoring dangerous promoter share pledge ratios).",
        body_style
    ))
    story.append(Paragraph(
        "<b>This platform solves these challenges by creating a unified, multi-pillar quantitative decision support engine:</b>",
        body_style
    ))

    benefits = [
        "<b>Eliminates Analysis Paralysis:</b> Combines Technicals (30%), Fundamentals (30%), AI News (20%), and Ownership Flows (20%) into a transparent <b>0 to 100 Combined Opportunity Score</b> with independent risk indexing.",
        "<b>Prevents Value Traps & 'Dead-Money' Breakouts:</b> Cross-checks technical momentum against fundamental solvency (debt-to-equity, cash flow) and institutional accumulation before suggesting a high-conviction setup.",
        "<b>Guards Against Hidden Risks:</b> Automatically flags promoter share pledges > 20%, earnings quality red flags, high institutional exits, and correlation penalties between momentum and news hype.",
        "<b>Explainable AI (Zero Black-Box Guessing):</b> Every score and rank is accompanied by dynamic audit evidence, data completeness percentages, and human-readable natural language investment rationales.",
        "<b>Strict Precision & Temporal Integrity:</b> Prevents future-data leakage through strict point-in-time calculation dates (as_of_date) and measures institutional stake changes in exact percentage points (pp)."
    ]
    for b in benefits:
        story.append(Paragraph(f"• {b}", bullet_style))

    story.append(Spacer(1, 10))

    # SUMMARY METRICS TABLE
    metric_data = [
        [
            Paragraph("<b>Pillar</b>", body_bold),
            Paragraph("<b>Weight</b>", body_bold),
            Paragraph("<b>Core Signal Measured</b>", body_bold),
            Paragraph("<b>Key Safeguards & Checks</b>", body_bold)
        ],
        [
            Paragraph("<b>Technical Engine</b>", body_style),
            Paragraph("30% (adj)", body_style),
            Paragraph("Multi-timeframe trend, 20d/50d breakout, volume expansion, ATR liquidity", body_style),
            Paragraph("Session VWAP reset, zero lookahead bias, missing input fallback to INSUFFICIENT_DATA", body_style)
        ],
        [
            Paragraph("<b>Fundamental Engine</b>", body_style),
            Paragraph("30% (adj)", body_style),
            Paragraph("YoY/QoQ revenue & PAT growth, operating margins, ROE, ROCE, debt coverage", body_style),
            Paragraph("Solvency checks, Piotroski/Altman quality signals, peer comparison against sector leader", body_style)
        ],
        [
            Paragraph("<b>AI News Intelligence</b>", body_style),
            Paragraph("20% (adj)", body_style),
            Paragraph("Exchange filings, SEBI orders, earnings catalysts, macro/OPEC global events", body_style),
            Paragraph("8-step transmission channel mapping, credibility & freshness decay, sentiment confidence", body_style)
        ],
        [
            Paragraph("<b>Institutional Ownership</b>", body_style),
            Paragraph("20% (adj)", body_style),
            Paragraph("FII/FPI and DII money flows, consecutive quarterly accumulation, mutual funds", body_style),
            Paragraph("Promoter pledge warning levels, absorption divergence (DII buying vs FII selling)", body_style)
        ],
        [
            Paragraph("<b>Independent Risk Index</b>", body_style),
            Paragraph("Negative Overlay", body_style),
            Paragraph("Volatility, high leverage, governance flags, negative earnings surprises", body_style),
            Paragraph("Classifies Low, Moderate, High, Very High; applies correlation dampening penalties", body_style)
        ]
    ]

    t_metrics = Table(metric_data, colWidths=[90, 65, 185, 164])
    t_metrics.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), LIGHT_BG),
        ('TEXTCOLOR', (0, 0), (-1, 0), PRIMARY),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
    ]))
    story.append(t_metrics)
    story.append(Spacer(1, 14))

    # SECTION 2: MODULE-BY-MODULE FEATURE DESCRIPTION
    story.append(Paragraph("2. Detailed Description of Platform Modules & Capabilities", h1_style))

    # Module 1
    story.append(Paragraph("A. Technical Screener & Discovery Engine (Part 1)", h2_style))
    story.append(Paragraph(
        "Scans every stock across NIFTY 500 daily to discover emerging momentum, swing opportunities, and institutional breakouts without future-data leakage.",
        body_style
    ))
    t1_bullets = [
        "<b>Multi-Timeframe Trend Engine:</b> Classifies trend structure across 20-day, 50-day, and 200-day EMAs. Returns <code>INSUFFICIENT_DATA</code> when required historical bars are unavailable.",
        "<b>Intraday & Session Integrity:</b> Strictly resets session VWAP and Open Range Breakout (ORB) on session boundaries to preserve multi-session reliability.",
        "<b>True Volume Expansion Scoring:</b> Differentiates random single-day volume spikes from sustained baseline-relative volume acceleration.",
        "<b>Dynamic Strategy Screening:</b> Supports Swing Trading, Breakout Hunters, and Intraday Momentum modes with configurable ATR volatility thresholds."
    ]
    for b in t1_bullets:
        story.append(Paragraph(f"• {b}", bullet_style))

    story.append(Spacer(1, 8))

    # Module 2
    story.append(Paragraph("B. Fundamental Analysis & Red Flag Detector (Part 2)", h2_style))
    story.append(Paragraph(
        "Automated financial health audit across all annual and quarterly filings, assessing whether underlying company earnings support market price action.",
        body_style
    ))
    t2_bullets = [
        "<b>Growth & Quality Metrics:</b> Tracks YoY and QoQ Revenue, EBITDA margins, Net Profit (PAT), EPS trajectory, and return on equity (ROE/ROCE).",
        "<b>Balance Sheet Solvency:</b> Computes Net Worth, Debt-to-Equity, Short/Long-Term Borrowings, Current & Quick ratios.",
        "<b>Automated Critical Red Flags:</b> Surfaces critical warnings for deteriorating debt service coverage, working capital strain, and negative operating cash flow.",
        "<b>Dynamic Sector Peer Benchmarking:</b> Automatically compares valuation (P/E, P/B, EV/EBITDA) against the industry sector leader."
    ]
    for b in t2_bullets:
        story.append(Paragraph(f"• {b}", bullet_style))

    story.append(Spacer(1, 8))

    # Module 3
    story.append(Paragraph("C. AI News & Market Intelligence Engine (Part 3)", h2_style))
    story.append(Paragraph(
        "Crawls legally accessible exchange announcements (BSE/NSE corporate filings, SEBI circulars) and financial feeds to translate raw news into quantified financial impact.",
        body_style
    ))
    t3_bullets = [
        "<b>Structured Taxonomy:</b> Classifies items into COMPANY_SPECIFIC, SECTOR_SPECIFIC, INDIAN_MARKET, GLOBAL_MACRO, or REGULATORY.",
        "<b>8-Point Chain-of-Transmission:</b> Explains <i>What Happened</i>, <i>Why it Matters</i>, <i>Affected Sectors & Stocks</i>, <i>Transmission Channel</i>, <i>Direction</i>, <i>Evidence</i>, and <i>Key Uncertainties</i>.",
        "<b>Freshness Decay & Credibility Weighting:</b> High-credibility regulatory filings receive priority weighting; stale news decay over time."
    ]
    for b in t3_bullets:
        story.append(Paragraph(f"• {b}", bullet_style))

    story.append(Spacer(1, 8))

    # Module 4
    story.append(Paragraph("D. Ownership & Institutional Money Flow Tracking (Part 4)", h2_style))
    story.append(Paragraph(
        "Monitors institutional smart money movements across foreign institutions (FII/FPI), domestic institutions (DII/Mutual Funds), and company promoters.",
        body_style
    ))
    t4_bullets = [
        "<b>Percentage-Point (pp) Precision:</b> Accurately computes absolute change in stake (e.g. 18.0% to 20.5% = +2.50 pp increase).",
        "<b>Consecutive Accumulation Detector:</b> Identifies multi-quarter institutional accumulation clusters (2Q, 3Q, 4Q+ consecutive inflows).",
        "<b>Domestic Absorption Divergence:</b> Spotlights resilient stocks where domestic mutual funds are absorbing heavy foreign institutional selling.",
        "<b>Promoter Pledge Risk Monitor:</b> Directly flags when promoter pledge exceeds safe regulatory thresholds (>20% or >50%)."
    ]
    for b in t4_bullets:
        story.append(Paragraph(f"• {b}", bullet_style))

    story.append(Spacer(1, 8))

    # Module 5
    story.append(Paragraph("E. Combined AI Filtering & Opportunity Engine (Part 6)", h2_style))
    story.append(Paragraph(
        "The quantitative brain connecting all research engines into an actionable, ranked investment pipeline.",
        body_style
    ))
    t5_bullets = [
        "<b>Dynamic Effective Weight Redistribution:</b> If any single pillar has missing inputs, its weight dynamically shifts to verified pillars without distorting results.",
        "<b>Correlation Dampening:</b> Automatically subtracts penalty points if high technical momentum and news sentiment are merely co-dependent hype.",
        "<b>Multimodal Confidence Index:</b> Computes a 0–100% confidence rating based on raw data completeness across all databases.",
        "<b>Comprehensive Stock Deep-Dive Modal:</b> Features visual breakdowns, pillar contributions, risk factor lists, and evidence hashes."
    ]
    for b in t5_bullets:
        story.append(Paragraph(f"• {b}", bullet_style))

    story.append(Spacer(1, 12))

    # SECTION 3: USER EXPERIENCE & ACCESSIBILITY
    story.append(Paragraph("3. Enhanced User Experience & Institutional-Grade UI", h1_style))
    story.append(Paragraph(
        "The front-end is crafted in React, Vite, and Material UI with an enlarged, high-contrast typography system (16.5px root scale) specifically tuned for long trading sessions. Analysts can seamlessly transition from high-level NIFTY 500 heatmaps to individual stock deep-dives in a single click.",
        body_style
    ))

    # Callout Box
    callout_data = [[
        Paragraph(
            "<b>Key Takeaway for Decision Makers:</b><br/>"
            "This platform replaces guesswork with verified quantitative convergence. A stock is only classified as a <b>HIGH-CONVICTION BULLISH OPPORTUNITY</b> when technical breakout strength, strong balance sheet fundamentals, positive regulatory or earnings catalysts, and institutional accumulation all align simultaneously.",
            callout_style
        )
    ]]
    t_callout = Table(callout_data, colWidths=[504])
    t_callout.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#EFF6FF")),
        ('BORDER', (0, 0), (-1, -1), 1, ACCENT),
        ('PADDING', (0, 0), (-1, -1), 10),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(t_callout)

    # Build document
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF generated successfully at {os.path.abspath(filename)}")

if __name__ == "__main__":
    build_pdf()

