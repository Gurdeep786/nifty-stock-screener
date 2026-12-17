package com.nifty.screener.repository;

import com.nifty.screener.models.VolumeLiquidity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VolumeLiquidityRepository extends JpaRepository<VolumeLiquidity, Long> {

    Optional<VolumeLiquidity> findFirstByStockSymbolIgnoreCaseOrderByDateDesc(String symbol);

    List<VolumeLiquidity> findByStockSymbolIgnoreCaseOrderByDateDesc(String symbol);
}
