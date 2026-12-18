package com.nifty.screener.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nifty.screener.dto.CustomScanDto.*;
import com.nifty.screener.models.WatchlistCategory;
import com.nifty.screener.models.WatchlistItem;
import com.nifty.screener.repository.WatchlistCategoryRepository;
import com.nifty.screener.repository.WatchlistItemRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class WatchlistService {

    private final WatchlistCategoryRepository categoryRepo;
    private final WatchlistItemRepository itemRepo;
    private final CustomScanService customScanService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public WatchlistService(
            WatchlistCategoryRepository categoryRepo,
            WatchlistItemRepository itemRepo,
            CustomScanService customScanService
    ) {
        this.categoryRepo = categoryRepo;
        this.itemRepo = itemRepo;
        this.customScanService = customScanService;
    }

    public List<WatchlistCategory> getCategories() {
        List<WatchlistCategory> all = categoryRepo.findAll(Sort.by(Sort.Direction.ASC, "id"));
        if (all.isEmpty()) {
            categoryRepo.save(new WatchlistCategory("High Priority"));
            categoryRepo.save(new WatchlistCategory("Less Priority"));
            all = categoryRepo.findAll(Sort.by(Sort.Direction.ASC, "id"));
        }
        return all;
    }

    public WatchlistCategory createCategory(String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Category name cannot be empty");
        }
        return categoryRepo.findByNameIgnoreCase(name)
                .orElseGet(() -> categoryRepo.save(new WatchlistCategory(name)));
    }

    public WatchlistItem addItem(Long categoryId, String rawSymbol, String companyName, String sector) {
        if (categoryId == null) {
            throw new IllegalArgumentException("Category is required");
        }
        String sym = rawSymbol == null ? "" : rawSymbol.trim().toUpperCase().replace(".NS", "");
        if (sym.isEmpty()) {
            throw new IllegalArgumentException("Symbol is required");
        }
        return itemRepo.findByCategoryIdAndSymbolIgnoreCase(categoryId, sym)
                .orElseGet(() -> itemRepo.save(new WatchlistItem(categoryId, sym, companyName, sector)));
    }

    public void removeItem(Long itemId) {
        itemRepo.deleteById(itemId);
    }

    public List<Map<String, Object>> getEnrichedItems(Long categoryId) {
        List<WatchlistItem> items = itemRepo.findByCategoryIdOrderByAddedDateDescIdDesc(categoryId);
        if (items.isEmpty()) {
            return List.of();
        }

        List<String> symbols = items.stream().map(WatchlistItem::getSymbol).distinct().toList();
        CustomScanRequest req = new CustomScanRequest();
        req.setCustomSymbols(symbols);
        req.setUniverseLimit(symbols.size());
        req.setMinPrice(0.0);

        CustomScanResponse scanRes = customScanService.runCustomScan(req);
        Map<String, Object> liveMapObj = new HashMap<>();
        if (scanRes != null && scanRes.getResults() != null) {
            for (var row : scanRes.getResults()) {
                liveMapObj.put(row.getSymbol().toUpperCase(), row);
            }
        }

        LocalDate today = LocalDate.now();
        List<Map<String, Object>> out = new ArrayList<>();
        for (WatchlistItem item : items) {
            var live = scanRes != null && scanRes.getResults() != null
                    ? scanRes.getResults().stream()
                        .filter(r -> r.getSymbol().equalsIgnoreCase(item.getSymbol()))
                        .findFirst().orElse(null)
                    : null;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("watchlist_id", item.getId());
            m.put("category_id", item.getCategoryId());
            m.put("symbol", item.getSymbol());
            m.put("company_name", live != null && live.getCompanyName() != null ? live.getCompanyName() : item.getCompanyName());
            m.put("sector", live != null && live.getSector() != null ? live.getSector() : item.getSector());
            m.put("added_date", item.getAddedDate().toString());
            m.put("days_since_added", Math.max(0, ChronoUnit.DAYS.between(item.getAddedDate(), today)));

            if (live != null) {
                Map<String, Object> liveFields = objectMapper.convertValue(live, new TypeReference<>() {});
                m.putAll(liveFields);
            }
            out.add(m);
        }
        return out;
    }
}

