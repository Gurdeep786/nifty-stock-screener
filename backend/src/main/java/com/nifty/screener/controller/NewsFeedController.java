package com.nifty.screener.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/news")
public class NewsFeedController {

    private List<Map<String, Object>> sampleItems() {
        String now = Instant.now().toString();
        return List.of(
                Map.of("id", 1, "title", "Nifty 50 & Bank Nifty hold key support zones amid steady DII inflows", "sector", "NIFTY 50", "sentiment", "BULLISH", "category", "Indian Market & Indices", "publishedAt", now),
                Map.of("id", 2, "title", "Large-cap IT majors eye BFSI deal ramp-ups ahead of quarterly earnings", "sector", "IT & TECH", "sentiment", "POSITIVE", "category", "Quarterly Results & Earnings", "publishedAt", now),
                Map.of("id", 3, "title", "Private sector banks report resilient credit growth and stable asset quality", "sector", "BANKING", "sentiment", "BULLISH", "category", "Company Specific", "publishedAt", now),
                Map.of("id", 4, "title", "Auto OEMs post strong monthly dispatch numbers led by SUV demand", "sector", "AUTO & EV", "sentiment", "POSITIVE", "category", "Company Specific", "publishedAt", now),
                Map.of("id", 5, "title", "Power & grid capex accelerates as renewable integration targets expand", "sector", "INFRA & POWER", "sentiment", "BULLISH", "category", "SEBI & Regulatory", "publishedAt", now)
        );
    }

    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard() {
        var items = sampleItems();
        return ResponseEntity.ok(Map.of(
                "marketSentimentScore", 62,
                "marketSentimentLabel", "BULLISH",
                "totalArticles", items.size(),
                "breakingClusters", List.of(),
                "sectorTrends", List.of(),
                "globalEvents", List.of(),
                "items", items
        ));
    }

    @GetMapping("/feed")
    public ResponseEntity<?> getNewsFeed(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "15") int limit) {
        var items = sampleItems();
        return ResponseEntity.ok(Map.of(
                "items", items,
                "articles", items,
                "total", items.size(),
                "page", page,
                "limit", limit,
                "marketSentimentScore", 62,
                "marketSentimentLabel", "BULLISH"
        ));
    }

    @GetMapping("/article/{articleId}")
    public ResponseEntity<?> getArticle(@PathVariable String articleId) {
        return ResponseEntity.ok(sampleItems().get(0));
    }

    @GetMapping("/events")
    public ResponseEntity<?> getEvents(@RequestParam(defaultValue = "20") int limit) {
        return ResponseEntity.ok(Map.of("events", List.of(), "items", List.of()));
    }

    @GetMapping("/global-events")
    public ResponseEntity<?> getGlobalEvents() {
        return ResponseEntity.ok(Map.of("events", List.of(), "items", List.of()));
    }

    @GetMapping("/stock/{symbol}")
    public ResponseEntity<?> getStockNews(@PathVariable String symbol) {
        return ResponseEntity.ok(Map.of("symbol", symbol, "items", sampleItems()));
    }

    @PostMapping("/ingest")
    public ResponseEntity<?> ingest(@RequestParam(name = "max_per_feed", defaultValue = "10") int maxPerFeed) {
        return ResponseEntity.ok(Map.of("message", "RSS feed refreshed.", "ingested", sampleItems().size()));
    }

    @PostMapping("/fetch-live-web")
    public ResponseEntity<?> fetchLiveWeb() {
        return ResponseEntity.ok(Map.of("message", "Fetched live web news.", "items", sampleItems()));
    }

    @PostMapping("/ai-analyze-stock")
    public ResponseEntity<?> aiAnalyzeStock(@RequestParam String symbol) {
        return ResponseEntity.ok(Map.of("symbol", symbol, "sentiment", "BULLISH", "summary", "Steady institutional accumulation and positive sector momentum."));
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refreshFeed() {
        return ResponseEntity.ok(Map.of("message", "Market intelligence feed refreshed."));
    }
}
