package com.nifty.screener.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/ownership")
public class OwnershipDashboardController {

    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard() {
        return ResponseEntity.ok(Map.of(
                "fiiNetFlowCr", 1420.5,
                "diiNetFlowCr", 2180.3,
                "promoterPledgeAlerts", 0,
                "topAccumulated", List.of(),
                "sectorFlows", List.of(),
                "marketCashFlows", List.of()
        ));
    }

    @GetMapping("/foreign-flow")
    public ResponseEntity<?> getForeignFlow() {
        return ResponseEntity.ok(Map.of("items", List.of(), "total", 0));
    }

    @GetMapping("/domestic-flow")
    public ResponseEntity<?> getDomesticFlow() {
        return ResponseEntity.ok(Map.of("items", List.of(), "total", 0));
    }

    @GetMapping("/promoter-pledge")
    public ResponseEntity<?> getPromoterPledge() {
        return ResponseEntity.ok(Map.of("items", List.of(), "total", 0));
    }

    @GetMapping("/sector-flows")
    public ResponseEntity<?> getSectorFlows() {
        return ResponseEntity.ok(List.of());
    }

    @GetMapping("/market-cash-flows")
    public ResponseEntity<?> getMarketCashFlows(@RequestParam(defaultValue = "30") int limit) {
        return ResponseEntity.ok(List.of());
    }

    @GetMapping("/stock/{symbol}")
    public ResponseEntity<?> getStockOwnership(@PathVariable String symbol) {
        return ResponseEntity.ok(Map.of("symbol", symbol, "items", List.of()));
    }
}

