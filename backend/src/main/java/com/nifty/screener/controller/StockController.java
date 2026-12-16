package com.nifty.screener.controller;

import com.nifty.screener.models.Stock;
import com.nifty.screener.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stocks")
@RequiredArgsConstructor
public class StockController {

    private final StockRepository stockRepository;

    @GetMapping("/search")
    public List<Stock> search(@RequestParam(required = false) String query) {
        if (query != null && !query.isBlank()) {
            return stockRepository.findBySymbolContainingIgnoreCase(query.trim());
        }
        return stockRepository.findAll();
    }

    @GetMapping("/{symbol}")
    public ResponseEntity<Stock> getBySymbol(@PathVariable String symbol) {
        return stockRepository.findBySymbolIgnoreCase(symbol.trim())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
