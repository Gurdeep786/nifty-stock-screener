package com.nifty.screener.controller;

import com.nifty.screener.dto.CustomScanDto.*;
import com.nifty.screener.repository.StockRepository;
import com.nifty.screener.service.CustomScanService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/technical/scan")
@RequiredArgsConstructor
public class CustomScanController {

    private final CustomScanService customScanService;
    private final StockRepository stockRepository;

    @GetMapping("/search")
    public List<Map<String, String>> searchStocks(@RequestParam(defaultValue = "") String q) {
        return customScanService.searchUniverse(q);
    }

    @GetMapping("/presets")
    public Map<String, Object> getPresets() {
        return Map.of("presets", customScanService.getPresets());
    }

    @PostMapping("/run")
    public CustomScanResponse runCustomScan(@RequestBody(required = false) CustomScanRequest req) {
        return customScanService.runCustomScan(req != null ? req : new CustomScanRequest());
    }

    @GetMapping("/market-environment")
    public Map<String, Object> getMarketEnvironment(
            @RequestParam(defaultValue = "500") int limit,
            @RequestParam(defaultValue = "false") boolean forceRefresh
    ) {
        return customScanService.getMarketEnvironment(limit, forceRefresh);
    }

    @GetMapping("/candles/{symbol}")
    public ResponseEntity<Map<String, Object>> getQuickCandles(
            @PathVariable String symbol,
            @RequestParam(defaultValue = "120") int days,
            @RequestParam(defaultValue = "1d") String interval
    ) {
        int clampedDays = Math.max(30, Math.min(days, 300));
        List<CandlePoint> candles = customScanService.getQuickCandles(symbol, clampedDays, interval);
        if (candles.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("detail", "No free candle data available for " + symbol.toUpperCase()));
        }
        return ResponseEntity.ok(Map.of(
                "symbol", symbol.trim().toUpperCase().replace(".NS", ""),
                "interval", interval,
                "count", candles.size(),
                "candles", candles
        ));
    }
}

