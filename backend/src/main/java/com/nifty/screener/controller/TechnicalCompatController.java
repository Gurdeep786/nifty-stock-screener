package com.nifty.screener.controller;

import com.nifty.screener.dto.CustomScanDto.*;
import com.nifty.screener.service.CustomScanService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/technical")
@RequiredArgsConstructor
public class TechnicalCompatController {

    private final CustomScanService customScanService;

    @GetMapping("/discovery")
    public Map<String, Object> getDiscovery(
            @RequestParam(defaultValue = "SWING") String strategy,
            @RequestParam(defaultValue = "100") int limit
    ) {
        CustomScanRequest req = new CustomScanRequest();
        req.setUniverseLimit(Math.min(Math.max(limit, 20), 150));
        CustomScanResponse resp = customScanService.runCustomScan(req);

        List<Map<String, Object>> candidates = resp.getResults().stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("symbol", r.getSymbol());
            m.put("company_name", r.getCompanyName());
            m.put("sector", r.getSector() != null ? r.getSector() : "NSE");
            m.put("close", r.getClose());
            m.put("day_change_pct", r.getDayChangePct());
            m.put("rvol", r.getRvol30d());
            m.put("rs_score", r.getRsScore());
            m.put("trend_classification", r.isAbove20Sma() && r.isAbove200Ema() ? "BULLISH" : (!r.isAbove20Sma() ? "BEARISH" : "NEUTRAL"));
            m.put("breakout_signal", !r.getEntrySignals().isEmpty() ? r.getEntrySignals().get(0) : null);
            m.put("composite_score", r.getRsScore());
            m.put("is_valid", true);
            return m;
        }).toList();

        return Map.of(
                "strategy", strategy,
                "total_scanned", resp.getTotalScanned(),
                "valid_count", candidates.size(),
                "candidates", candidates
        );
    }

    @GetMapping("/discovery/bullish")
    public Map<String, Object> getBullish(@RequestParam(defaultValue = "50") int limit) {
        CustomScanRequest req = new CustomScanRequest();
        req.setUniverseLimit(50);
        req.setAbove20Sma(true);
        req.setMinRsScore(65.0);
        CustomScanResponse resp = customScanService.runCustomScan(req);
        return Map.of("count", resp.getTotalMatched(), "candidates", resp.getResults());
    }

    @GetMapping("/discovery/bearish")
    public Map<String, Object> getBearish(@RequestParam(defaultValue = "50") int limit) {
        CustomScanRequest req = new CustomScanRequest();
        req.setUniverseLimit(50);
        req.setEntrySignals(List.of("CLIMAX_REVERSAL"));
        CustomScanResponse resp = customScanService.runCustomScan(req);
        return Map.of("count", resp.getTotalMatched(), "candidates", resp.getResults());
    }

    @PostMapping("/discovery/scan")
    public Map<String, Object> triggerDiscoveryScan(@RequestParam(defaultValue = "100") int limit) {
        CustomScanRequest req = new CustomScanRequest();
        req.setUniverseLimit(Math.min(Math.max(limit, 20), 150));
        req.setForceRefresh(true);
        CustomScanResponse resp = customScanService.runCustomScan(req);
        return Map.of("status", "completed", "scanned", resp.getTotalScanned(), "matched", resp.getTotalMatched());
    }

    @PostMapping("/volume/sync-daily")
    public Map<String, Object> syncDaily() {
        CustomScanRequest req = new CustomScanRequest();
        req.setUniverseLimit(50);
        req.setForceRefresh(true);
        CustomScanResponse resp = customScanService.runCustomScan(req);
        return Map.of("status", "synced", "total_evaluated", resp.getTotalScanned());
    }

    @GetMapping("/stock/{symbol}/candles")
    public ResponseEntity<?> getStockCandles(
            @PathVariable String symbol,
            @RequestParam(defaultValue = "90") int limit
    ) {
        List<CandlePoint> candles = customScanService.getQuickCandles(symbol, Math.max(30, Math.min(limit, 250)));
        if (candles.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("detail", "No candle data for " + symbol));
        }
        return ResponseEntity.ok(candles);
    }

    @GetMapping("/stock/{symbol}/explanation")
    public Map<String, Object> getStockExplanation(@PathVariable String symbol) {
        return Map.of(
                "symbol", symbol.toUpperCase(),
                "summary", "Live technical evaluation via Spring Boot Yahoo Finance engine.",
                "factors", List.of("Relative Strength Rank", "SMA 10/20 & EMA 21/50/200 Alignment", "VCP Contraction & RVOL")
        );
    }

    @GetMapping("/config")
    public Map<String, Object> getConfig() {
        return Map.of("default_universe_limit", 150, "cache_ttl_hours", 4, "data_provider", "Yahoo Finance (Free)");
    }

    @PutMapping("/config")
    public Map<String, Object> updateConfig(@RequestBody Map<String, Object> payload) {
        return Map.of("status", "updated", "config", payload);
    }

    @GetMapping("/strategies")
    public Map<String, Object> getStrategies() {
        return Map.of("strategies", customScanService.getPresets());
    }
}

