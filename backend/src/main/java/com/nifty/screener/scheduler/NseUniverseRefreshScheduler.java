package com.nifty.screener.scheduler;

import com.nifty.screener.service.CustomScanService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically refreshes the in-memory NSE stock universe (symbols, company names, sectors)
 * every 6 hours at 00:00, 06:00, 12:00, and 18:00 IST.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class NseUniverseRefreshScheduler {

    public static final String REFRESH_CRON = "0 0 0,6,12,18 * * *";
    public static final String IST_ZONE = "Asia/Kolkata";

    private final CustomScanService customScanService;

    @Scheduled(cron = REFRESH_CRON, zone = IST_ZONE)
    public void refreshEverySixHours() {
        long startMs = System.currentTimeMillis();
        log.info("[Scheduler] Starting 6-hour NSE universe CSV refresh...");
        try {
            int count = customScanService.refreshNseUniverse();
            long elapsedMs = System.currentTimeMillis() - startMs;
            log.info("[Scheduler] Completed NSE universe refresh: {} symbols loaded in {} ms", count, elapsedMs);
        } catch (Exception e) {
            log.error("[Scheduler] NSE universe refresh failed: {}", e.getMessage(), e);
        }
    }
}

