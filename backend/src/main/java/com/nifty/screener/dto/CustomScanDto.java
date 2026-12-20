package com.nifty.screener.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class CustomScanDto {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomScanRequest {
        @JsonProperty("universe_limit")
        private Integer universeLimit = 150;

        @JsonProperty("force_refresh")
        private Boolean forceRefresh = false;

        @JsonProperty("min_price")
        private Double minPrice;

        @JsonProperty("max_price")
        private Double maxPrice;

        @JsonProperty("min_day_change_pct")
        private Double minDayChangePct;

        @JsonProperty("min_avg_vol_30d")
        private Long minAvgVol30d;

        @JsonProperty("min_rvol_30d")
        private Double minRvol30d;

        @JsonProperty("min_turnover_cr")
        private Double minTurnoverCr;

        @JsonProperty("min_perf_1m_pct")
        private Double minPerf1mPct;

        @JsonProperty("min_perf_3m_pct")
        private Double minPerf3mPct;

        @JsonProperty("min_rally_4m_pct")
        private Double minRally4mPct;

        @JsonProperty("max_pullback_pct")
        private Double maxPullbackPct;

        @JsonProperty("min_rs_score")
        private Double minRsScore;

        @JsonProperty("max_dist_52w_high_pct")
        private Double maxDist52wHighPct;

        @JsonProperty("min_pct_above_52w_low")
        private Double minPctAbove52wLow;

        @JsonProperty("max_months_since_52w_high")
        private Integer maxMonthsSince52wHigh;

        @JsonProperty("above_10_sma")
        private Boolean above10Sma = false;

        @JsonProperty("above_20_sma")
        private Boolean above20Sma = false;

        @JsonProperty("sma_20_rising")
        private Boolean sma20Rising = false;

        @JsonProperty("above_50_sma")
        private Boolean above50Sma = false;

        @JsonProperty("above_200_sma")
        private Boolean above200Sma = false;

        @JsonProperty("sma_50_above_200")
        private Boolean sma50Above200 = false;

        @JsonProperty("sma_200_rising_3m")
        private Boolean sma200Rising3m = false;

        @JsonProperty("above_21_ema")
        private Boolean above21Ema = false;

        @JsonProperty("above_50_ema")
        private Boolean above50Ema = false;

        @JsonProperty("above_200_ema")
        private Boolean above200Ema = false;

        @JsonProperty("min_purple_dots_4m")
        private Integer minPurpleDots4m;

        @JsonProperty("max_last_bar_range_pct")
        private Double maxLastBarRangePct;

        @JsonProperty("require_vcp_contraction")
        private Boolean requireVcpContraction = false;

        @JsonProperty("entry_signals")
        private List<String> entrySignals = new ArrayList<>();

        @JsonProperty("signal_mode")
        private String signalMode = "ANY";

        @JsonProperty("custom_symbols")
        private List<String> customSymbols = new ArrayList<>();

        @JsonProperty("cap_filter")
        private String capFilter = "ALL";
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomScanStockResult {
        private String symbol;
        @JsonProperty("company_name")
        private String companyName;
        private String sector;
        @JsonProperty("cap_category")
        private String capCategory;
        private double close;
        @JsonProperty("day_change_pct")
        private double dayChangePct;
        private long volume;
        @JsonProperty("avg_vol_30d")
        private long avgVol30d;
        @JsonProperty("rvol_30d")
        private double rvol30d;
        @JsonProperty("turnover_cr")
        private double turnoverCr;
        @JsonProperty("perf_1w_pct")
        private double perf1wPct;
        @JsonProperty("perf_1m_pct")
        private double perf1mPct;
        @JsonProperty("perf_3m_pct")
        private double perf3mPct;
        @JsonProperty("rally_4m_pct")
        private double rally4mPct;
        @JsonProperty("pullback_pct")
        private double pullbackPct;
        @JsonProperty("rs_score")
        private double rsScore;
        @JsonProperty("dist_from_52w_high_pct")
        private double distFrom52wHighPct;
        @JsonProperty("pct_above_52w_low")
        private double pctAbove52wLow;
        @JsonProperty("months_since_52w_high")
        private double monthsSince52wHigh;
        @JsonProperty("purple_dots_4m")
        private int purpleDots4m;
        @JsonProperty("last_bar_range_pct")
        private double lastBarRangePct;
        @JsonProperty("above_10_sma")
        private boolean above10Sma;
        @JsonProperty("above_20_sma")
        private boolean above20Sma;
        @JsonProperty("sma_20_rising")
        private boolean sma20Rising;
        @JsonProperty("above_50_sma")
        private boolean above50Sma;
        @JsonProperty("above_200_sma")
        private boolean above200Sma;
        @JsonProperty("sma_50_above_200")
        private boolean sma50Above200;
        @JsonProperty("sma_200_rising_3m")
        private boolean sma200Rising3m;
        @JsonProperty("above_21_ema")
        private boolean above21Ema;
        @JsonProperty("above_50_ema")
        private boolean above50Ema;
        @JsonProperty("above_200_ema")
        private boolean above200Ema;
        @JsonProperty("vcp_contracting")
        private boolean vcpContracting;
        @JsonProperty("suggested_sl_pct")
        private double suggestedSlPct;
        @JsonProperty("pos_size_1pct_risk")
        private double posSize1pctRisk;
        @JsonProperty("entry_signals")
        private List<String> entrySignals;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MarketEnvironmentSummary {
        @JsonProperty("index_name")
        @Builder.Default
        private String indexName = "NIFTY MIDCAP 50";
        @JsonProperty("index_close")
        private Double indexClose;
        @JsonProperty("index_sma_20")
        private Double indexSma20;
        @JsonProperty("index_above_20_sma")
        private Boolean indexAbove20Sma;
        @JsonProperty("pct_above_20_sma")
        private double pctAbove20Sma;
        @JsonProperty("pct_above_200_ema")
        private double pctAbove200Ema;
        @JsonProperty("total_evaluated")
        private int totalEvaluated;
        @JsonProperty("as_of_date")
        private String asOfDate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomScanResponse {
        @JsonProperty("total_scanned")
        private int totalScanned;
        @JsonProperty("total_matched")
        private int totalMatched;
        @JsonProperty("from_cache")
        private boolean fromCache;
        @JsonProperty("cache_age_minutes")
        private double cacheAgeMinutes;
        @JsonProperty("market_environment")
        private MarketEnvironmentSummary marketEnvironment;
        private List<CustomScanStockResult> results;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ScanPreset {
        private String id;
        private String playbook;
        private String name;
        private String description;
        private Map<String, Object> params;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CandlePoint {
        private String date;
        private double open;
        private double high;
        private double low;
        private double close;
        private long volume;
        @JsonProperty("day_change_pct")
        private double dayChangePct;
        @JsonProperty("purple_dot")
        private boolean purpleDot;
        private Double sma10;
        private Double sma20;
        private Double sma50;
        private Double sma200;
        private Double ema10;
        private Double ema20;
        private Double ema21;
        private Double ema50;
        private Double ema200;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OhlcvBar {
        private String date;
        private double open;
        private double high;
        private double low;
        private double close;
        private long volume;
    }
}

