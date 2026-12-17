package com.nifty.screener.controller;

import com.nifty.screener.models.OwnershipData;
import com.nifty.screener.repository.OwnershipDataRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ownership")
@RequiredArgsConstructor
public class OwnershipDataController {

    private final OwnershipDataRepository ownershipDataRepository;

    @GetMapping("/{symbol}")
    public List<OwnershipData> getBySymbol(@PathVariable String symbol) {
        return ownershipDataRepository.findByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim());
    }

    @GetMapping("/{symbol}/latest")
    public ResponseEntity<OwnershipData> getLatest(@PathVariable String symbol) {
        return ownershipDataRepository.findFirstByStockSymbolIgnoreCaseOrderByCalculatedAtDesc(symbol.trim())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
