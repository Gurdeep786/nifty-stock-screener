package com.nifty.screener.controller;

import com.nifty.screener.models.AppUser;
import com.nifty.screener.models.WatchlistCategory;
import com.nifty.screener.models.WatchlistItem;
import com.nifty.screener.repository.AppUserRepository;
import com.nifty.screener.repository.WatchlistItemRepository;
import com.nifty.screener.service.WatchlistService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/technical/watchlist")
public class WatchlistController {

    private final WatchlistService watchlistService;
    private final WatchlistItemRepository watchlistItemRepository;
    private final AppUserRepository appUserRepository;

    public WatchlistController(WatchlistService watchlistService,
                               WatchlistItemRepository watchlistItemRepository,
                               AppUserRepository appUserRepository) {
        this.watchlistService = watchlistService;
        this.watchlistItemRepository = watchlistItemRepository;
        this.appUserRepository = appUserRepository;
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
    public List<Map<String, Object>> getItems(@RequestParam Long categoryId, Authentication authentication) {
        AppUser currentUser = authentication != null
                ? appUserRepository.findByUsernameIgnoreCase(authentication.getName()).orElse(null)
                : null;
        boolean isAdmin = currentUser != null && "ADMIN".equalsIgnoreCase(currentUser.getRole().getName());

        List<WatchlistItem> dbItems = watchlistItemRepository.findByCategoryIdOrderByAddedDateDescIdDesc(categoryId);
        Map<Long, WatchlistItem> byId = dbItems.stream()
                .collect(java.util.stream.Collectors.toMap(WatchlistItem::getId, i -> i, (a, b) -> a));
        Map<Long, String> usernamesById = appUserRepository.findAll().stream()
                .collect(java.util.stream.Collectors.toMap(
                        AppUser::getId,
                        u -> {
                            String full = ((u.getFirstName() != null ? u.getFirstName() : "") + " " + (u.getLastName() != null ? u.getLastName() : "")).trim();
                            return full.isEmpty() ? u.getUsername() : full;
                        },
                        (a, b) -> a));

        return watchlistService.getEnrichedItems(categoryId).stream()
                .filter(row -> {
                    if (isAdmin || currentUser == null) return true;
                    Object idObj = row.get("watchlist_id") != null ? row.get("watchlist_id") : row.get("id");
                    if (idObj == null) return true;
                    WatchlistItem item = byId.get(Long.valueOf(idObj.toString()));
                    return item != null && currentUser.getId().equals(item.getUserId());
                })
                .peek(row -> {
                    Object idObj = row.get("watchlist_id") != null ? row.get("watchlist_id") : row.get("id");
                    if (idObj != null) {
                        WatchlistItem item = byId.get(Long.valueOf(idObj.toString()));
                        if (item != null) {
                            row.put("user_id", item.getUserId());
                            String uname = item.getUserId() != null ? usernamesById.get(item.getUserId()) : null;
                            row.put("added_by_username", uname != null ? uname : "—");
                        }
                    }
                })
                .toList();
    }

    @PostMapping("/items")
    public WatchlistItem addItem(@RequestBody Map<String, Object> body, Authentication authentication) {
        Long categoryId = body.get("categoryId") != null ? Long.valueOf(body.get("categoryId").toString()) : null;
        String symbol = body.get("symbol") != null ? body.get("symbol").toString() : null;
        String companyName = body.get("companyName") != null ? body.get("companyName").toString() : null;
        String sector = body.get("sector") != null ? body.get("sector").toString() : null;
        WatchlistItem saved = watchlistService.addItem(categoryId, symbol, companyName, sector);
        if (authentication != null) {
            appUserRepository.findByUsernameIgnoreCase(authentication.getName()).ifPresent(user -> {
                saved.setUserId(user.getId());
                watchlistItemRepository.save(saved);
            });
        }
        return saved;
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<Void> removeItem(@PathVariable Long id) {
        watchlistService.removeItem(id);
        return ResponseEntity.noContent().build();
    }
}

