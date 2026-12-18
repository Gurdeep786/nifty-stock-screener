package com.nifty.screener.repository;

import com.nifty.screener.models.WatchlistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface WatchlistItemRepository extends JpaRepository<WatchlistItem, Long> {
    List<WatchlistItem> findByCategoryIdOrderByAddedDateDescIdDesc(Long categoryId);
    Optional<WatchlistItem> findByCategoryIdAndSymbolIgnoreCase(Long categoryId, String symbol);
}

