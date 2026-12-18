package com.nifty.screener.repository;

import com.nifty.screener.models.WatchlistCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface WatchlistCategoryRepository extends JpaRepository<WatchlistCategory, Long> {
    Optional<WatchlistCategory> findByNameIgnoreCase(String name);
}

