package com.nifty.screener.controller;

import com.nifty.screener.models.WatchlistCategory;
import com.nifty.screener.models.WatchlistItem;
import com.nifty.screener.service.WatchlistService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/technical/watchlist")
public class WatchlistController {

    private final WatchlistService watchlistService;

    public WatchlistController(WatchlistService watchlistService) {
        this.watchlistService = watchlistService;
    }

    @GetMapping("/categories")
    public List<WatchlistCategory> getCategories() {
        return watchlistService.getCategories();
    }

    @PostMapping("/categories")
    public WatchlistCategory createCategory(@RequestBody Map<String, String> body) {
        return watchlistService.createCategory(body.get("name"));
    }

    @GetMapping("/items")
    public List<Map<String, Object>> getItems(@RequestParam Long categoryId) {
        return watchlistService.getEnrichedItems(categoryId);
    }

    @PostMapping("/items")
    public WatchlistItem addItem(@RequestBody Map<String, Object> body) {
        Long categoryId = body.get("categoryId") != null ? Long.valueOf(body.get("categoryId").toString()) : null;
        String symbol = body.get("symbol") != null ? body.get("symbol").toString() : null;
        String companyName = body.get("companyName") != null ? body.get("companyName").toString() : null;
        String sector = body.get("sector") != null ? body.get("sector").toString() : null;
        return watchlistService.addItem(categoryId, symbol, companyName, sector);
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<Void> removeItem(@PathVariable Long id) {
        watchlistService.removeItem(id);
        return ResponseEntity.noContent().build();
    }
}

