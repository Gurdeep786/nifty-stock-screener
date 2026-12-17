package com.nifty.screener.controller;

import com.nifty.screener.models.NewsSentiment;
import com.nifty.screener.repository.NewsSentimentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/news-sentiment")
@RequiredArgsConstructor
public class NewsSentimentController {

    private final NewsSentimentRepository newsSentimentRepository;

    @GetMapping("/{symbol}")
    public List<NewsSentiment> getBySymbol(@PathVariable String symbol) {
        return newsSentimentRepository.findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim());
    }

    @GetMapping("/{symbol}/latest")
    public ResponseEntity<NewsSentiment> getLatest(@PathVariable String symbol) {
        return newsSentimentRepository.findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
