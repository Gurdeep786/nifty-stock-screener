package com.nifty.screener.repository;

import com.nifty.screener.models.NewsSentiment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface NewsSentimentRepository extends JpaRepository<NewsSentiment, Long> {

    Optional<NewsSentiment> findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);

    List<NewsSentiment> findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);
}
