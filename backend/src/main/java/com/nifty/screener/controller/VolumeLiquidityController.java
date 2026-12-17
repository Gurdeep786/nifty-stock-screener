package com.nifty.screener.controller;

import com.nifty.screener.models.VolumeLiquidity;
import com.nifty.screener.repository.VolumeLiquidityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/volume-liquidity")
@RequiredArgsConstructor
public class VolumeLiquidityController {

    private final VolumeLiquidityRepository volumeLiquidityRepository;

    @GetMapping("/{symbol}")
    public List<VolumeLiquidity> getBySymbol(@PathVariable String symbol) {
        return volumeLiquidityRepository.findByStockSymbolIgnoreCaseOrderByDateDesc(symbol.trim());
    }

    @GetMapping("/{symbol}/latest")
    public ResponseEntity<VolumeLiquidity> getLatest(@PathVariable String symbol) {
        return volumeLiquidityRepository.findFirstByStockSymbolIgnoreCaseOrderByDateDesc(symbol.trim())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
