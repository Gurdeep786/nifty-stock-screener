package com.nifty.screener.repository;

import com.nifty.screener.models.OwnershipData;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OwnershipDataRepository extends JpaRepository<OwnershipData, Long> {

    Optional<OwnershipData> findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);

    List<OwnershipData> findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(String symbol);
}
