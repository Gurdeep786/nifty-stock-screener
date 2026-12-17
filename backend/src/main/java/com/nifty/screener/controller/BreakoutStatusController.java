package com.nifty.screener.controller;

import com.nifty.screener.models.BreakoutStatus;
import com.nifty.screener.repository.BreakoutStatusRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/breakout-status")
@RequiredArgsConstructor
public class BreakoutStatusController {

    private final BreakoutStatusRepository breakoutStatusRepository;

    @GetMapping("/{symbol}")
    public List<BreakoutStatus> getBySymbol(@PathVariable String symbol) {
        return breakoutStatusRepository.findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim());
    }

    @GetMapping("/{symbol}/latest")
    public ResponseEntity<BreakoutStatus> getLatest(@PathVariable String symbol) {
        return breakoutStatusRepository.findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
