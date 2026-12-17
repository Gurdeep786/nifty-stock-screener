package com.nifty.screener.controller;

import com.nifty.screener.models.FundamentalData;
import com.nifty.screener.repository.FundamentalDataRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/fundamental")
@RequiredArgsConstructor
public class FundamentalDataController {

    private final FundamentalDataRepository fundamentalDataRepository;

    @GetMapping("/{symbol}")
    public List<FundamentalData> getBySymbol(@PathVariable String symbol) {
        return fundamentalDataRepository.findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim());
    }

    @GetMapping("/{symbol}/latest")
    public ResponseEntity<FundamentalData> getLatest(@PathVariable String symbol) {
        return fundamentalDataRepository.findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
