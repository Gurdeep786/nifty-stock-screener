package com.nifty.screener.scheduler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nifty.screener.repository.StockRepository;
import com.nifty.screener.service.CustomScanService;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;

import java.lang.reflect.Method;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class NseUniverseRefreshSchedulerTest {

    @Test
    void scheduledCronFiresEverySixHoursIst() throws Exception {
        Method method = NseUniverseRefreshScheduler.class.getMethod("refreshEverySixHours");
        Scheduled scheduled = method.getAnnotation(Scheduled.class);
        assertNotNull(scheduled, "Expected @Scheduled annotation on refreshEverySixHours()");
        assertEquals("0 0 0,6,12,18 * * *", scheduled.cron());
        assertEquals("Asia/Kolkata", scheduled.zone());

        CronExpression cron = CronExpression.parse(scheduled.cron());
        ZoneId ist = ZoneId.of(scheduled.zone());
        ZonedDateTime start = ZonedDateTime.of(2026, 12, 26, 5, 0, 0, 0, ist);

        ZonedDateTime run1 = cron.next(start);
        ZonedDateTime run2 = cron.next(run1);
        ZonedDateTime run3 = cron.next(run2);
        ZonedDateTime run4 = cron.next(run3);

        assertEquals(6, run1.getHour());
        assertEquals(12, run2.getHour());
        assertEquals(18, run3.getHour());
        assertEquals(0, run4.getHour());
        assertEquals(27, run4.getDayOfMonth());
    }

    @Test
    void schedulerLoadsFullUniverseAndEnablesGlobalSearch() {
        StockRepository stockRepository = mock(StockRepository.class);
        CustomScanService customScanService = new CustomScanService(stockRepository, new ObjectMapper());
        NseUniverseRefreshScheduler scheduler = new NseUniverseRefreshScheduler(customScanService);

        scheduler.refreshEverySixHours();

        List<Map<String, String>> matches = customScanService.searchUniverse("cu");
        assertFalse(matches.isEmpty(), "Expected global search for 'cu' to return matches after scheduler run");
        assertTrue(matches.stream().anyMatch(m -> "CUB".equals(m.get("symbol")) || "CUPID".equals(m.get("symbol"))),
                "Expected CUB or CUPID in search results, got: " + matches);
    }
}

