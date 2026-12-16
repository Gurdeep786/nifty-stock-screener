package com.nifty.screener.repository;

import com.nifty.screener.models.BreakoutStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BreakoutStatusRepository extends JpaRepository<BreakoutStatus, Long> {

    Optional<BreakoutStatus> findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);

    List<BreakoutStatus> findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);
}
