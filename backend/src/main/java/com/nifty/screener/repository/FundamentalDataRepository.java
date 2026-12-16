package com.nifty.screener.repository;

import com.nifty.screener.models.FundamentalData;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FundamentalDataRepository extends JpaRepository<FundamentalData, Long> {

    Optional<FundamentalData> findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);

    List<FundamentalData> findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);
}
