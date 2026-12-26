package com.nifty.screener.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nifty.screener.dto.CustomScanDto.*;
import com.nifty.screener.models.Stock;
import com.nifty.screener.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
@Slf4j
public class CustomScanService {

    private static final long CACHE_TTL_MS = 30L * 60L * 1000L;
    private static final long UNIVERSE_TTL_MS = 24L * 60L * 60L * 1000L; // Daily refresh
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private static final List<String> LIQUID_PRIORITY_SYMBOLS = List.of(
            "RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY", "SBIN", "BHARTIARTL",
            "LT", "AXISBANK", "KOTAKBANK", "BAJFINANCE", "TITAN", "SUNPHARMA",
            "TRENT", "BEL", "HAL", "MAZDOCK", "COCHINSHIP", "GRSE", "PARAS",
            "MCX", "BSE", "IREDA", "NATIONALUM", "ZENTEC", "KAYNES", "PAYTM",
            "AEGISLOG", "EXICOM", "NETWEB", "MTARTECH", "LAURUSLABS",
            "SHILPAMED", "E2E", "AEROFLEX", "SBCL", "TBZ", "RRKABEL", "PCJEWELLER",
            "TATASTEEL", "TATACHEM", "INDIGOPNTS", "CARRARO",
            "EPACK", "DIXON", "POLYCAB", "KEI", "PERSISTENT", "COFORGE", "KPITTECH",
            "TATAELXSI", "ASTRAL", "DEEPAKNTR", "NAVINFLUOR", "SOLARINDS", "BDL",
            "BHEL", "PFC", "RECLTD", "NHPC", "SJVN", "IRFC", "RVNL", "TITAGARH",
            "SUZLON", "INOXWIND", "ADANIPOWER", "ADANIENT", "JSWSTEEL", "HINDALCO",
            "VEDL", "NMDC", "COALINDIA", "ONGC", "NTPC", "POWERGRID", "DLF",
            "LODHA", "PRESTIGE", "OBEROIRLTY", "GODREJPROP", "ETERNAL",
            "POLICYBZR", "NYKAA", "ANGELONE", "CDSL", "CAMS", "KFINTECH",
            "ABCAPITAL", "CHOLAFIN", "SHRIRAMFIN", "MUTHOOTFIN", "MANAPPURAM",
            "CUMMINSIND", "THERMAX", "CGPOWER", "SIEMENS", "ABB", "BHARATFORG",
            "SONACOMS", "MOTHERSON", "TVSMOTOR", "BAJAJ-AUTO", "EICHERMOT", "M&M",
            "MARUTI", "HEROMOTOCO", "APOLLOHOSP", "MAXHEALTH", "FORTIS", "LUPIN",
            "AUROPHARMA", "DRREDDY", "CIPLA", "DIVISLAB", "GLENMARK", "GRANULES",
            "INDHOTEL", "EIHOTEL", "CHALET", "LEMONTREE", "INDIGO",
            "KALYANKJIL", "SENCO", "DMART", "VBL", "GODREJCP", "DABUR",
            "MARICO", "ITC", "HINDUNILVR", "NESTLEIND", "COLPAL", "BRITANNIA",
            "SAKSOFT", "QUICKHEAL", "OLAELEC", "TRIVENI", "PRECISION", "INDOCO",
            "JAGRAN", "BALRAMCHIN", "KMSUGAR", "REFEX", "RELINFRA", "SHK"
    );

    private final StockRepository stockRepository;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private final Map<String, List<OhlcvBar>> barsCache = new ConcurrentHashMap<>();
    private volatile List<OhlcvBar> indexBarsCache = null;
    private volatile long cacheUpdatedAtMs = 0L;
    private final Map<String, StockMeta> dynamicNseUniverse = new ConcurrentHashMap<>();
    private volatile boolean nseUniverseLoaded = false;
    private volatile long nseUniverseLoadedAtMs = 0L;
    private final AtomicLong activeScanSeq = new AtomicLong(0);
    private final ConcurrentHashMap<String, CompletableFuture<Void>> inFlightFetches = new ConcurrentHashMap<>();
    private final ExecutorService yahooPool = Executors.newFixedThreadPool(12);

    public List<ScanPreset> getPresets() {
        return List.of(
                preset("volume_surge", "Swing Momentum Roadmap (Manas Arora)", "Volume Surge Momentum",
                        "Price >= ₹30, Day Gain >= 3%, 30D Avg Vol >= 2L, RVOL >= 3x.",
                        mapOf(30, null, 3.0, 200000L, 3.0, null, null, null, null, null, null,
                                false, false, false, false, false, false, null, null, false, List.of())),
                preset("vcp_tight_base", "Swing Momentum Roadmap (Manas Arora)", "VCP Tight Consolidation",
                        "4M Rally >= 30%, Pullback <= 25%, Rising 20 SMA, Contracting VCP & Bar <= 4%.",
                        mapOf(30, null, null, 200000L, null, null, null, null, 30.0, 25.0, null,
                                false, true, true, false, false, false, 1, 4.0, true, List.of())),
                preset("one_month_breakout", "Swing Momentum Roadmap (Manas Arora)", "1-Month High Breakout",
                        "Fresh 21-day high above rising 20 SMA with >= 1.5x RVOL.",
                        mapOf(30, null, 1.0, 200000L, 1.5, null, null, null, null, 15.0, null,
                                false, true, true, false, false, false, null, null, false, List.of("ONE_MONTH_HIGH", "STRONG_START"))),
                preset("perf_3m_leaders", "Swing Momentum Roadmap (Manas Arora)", "3-Month Leaders (30%+)",
                        "Price >= ₹30, Day Gain >= 3%, 30D Avg Vol >= 2L, RVOL >= 3x, 3M Return >= 30%.",
                        mapOf(30, null, 3.0, 200000L, 3.0, null, null, 30.0, null, null, null,
                                false, false, false, false, false, false, null, null, false, List.of())),
                preset("early_turnaround_1m", "Swing Momentum Roadmap (Manas Arora)", "Early Turnaround (1M 10%+)",
                        "Price >= ₹30, Day Gain >= 3%, 30D Avg Vol >= 2L, 1M Return >= 10%.",
                        mapOf(30, null, 3.0, 200000L, null, null, 10.0, null, null, null, null,
                                false, false, false, false, false, false, null, null, false, List.of())),
                preset("climax_mean_reversion", "Swing Momentum Roadmap (Manas Arora)", "Oversold Climax Reversal",
                        "4+ consecutive red sessions stretched >=15% below 20 SMA.",
                        mapOf(30, null, null, 200000L, null, null, null, null, null, null, null,
                                false, false, false, false, false, false, null, null, false, List.of("CLIMAX_REVERSAL"))),
                preset("high_rs_leaders", "Institutional RS & 5 Entries (Himanshu Sharma EP-74)", "High RS Trend Leaders (80+)",
                        "Price >= ₹10, 30D Turnover >= ₹7 Cr, above 21/50/200 EMA & RS Rank >= 80.",
                        mapOf(10, null, null, null, null, 7.0, null, null, null, 25.0, 80.0,
                                false, false, false, true, true, true, null, null, false, List.of())),
                preset("active_entry_setups", "Institutional RS & 5 Entries (Himanshu Sharma EP-74)", "5 Technical Entry Setups",
                        "Above 200 EMA, >= ₹7 Cr turnover, RS >= 70 matching Breakout, Pivot, Pullback, Shakeout or Gap-Up.",
                        mapOf(10, null, null, null, null, 7.0, null, null, null, null, 70.0,
                                false, false, false, false, false, true, null, null, false,
                                List.of("STANDARD_BREAKOUT", "PIVOT_BREAKOUT", "PULLBACK_EMA", "SHAKEOUT", "GAP_UP"))),
                preset("manas_super_performance", "Manas Arora Scan Formula (Stage-2 Super-Performance)", "Stage-2 Super-Performance (52W / 200 MA)",
                        "Price >= ₹30, within 25% of 52W High, >= 50% up from 52W Low, new 52W High within 6M, Price > 50/200 MA, 50 MA > 200 MA, 200 MA rising >= 3M.",
                        stage2Params())
        );
    }

    private Map<String, Object> stage2Params() {
        Map<String, Object> m = mapOf(30, null, null, null, null, null, null, null, null, null, null,
                false, false, false, false, false, false, null, null, false, List.of());
        m.put("max_dist_52w_high_pct", 25.0);
        m.put("min_pct_above_52w_low", 50.0);
        m.put("max_months_since_52w_high", 6);
        m.put("above_50_sma", true);
        m.put("above_200_sma", true);
        m.put("sma_50_above_200", true);
        m.put("sma_200_rising_3m", true);
        return m;
    }

    private ScanPreset preset(String id, String playbook, String name, String desc, Map<String, Object> params) {
        return ScanPreset.builder().id(id).playbook(playbook).name(name).description(desc).params(params).build();
    }

    private Map<String, Object> mapOf(
            Integer minPrice, Integer maxPrice, Double minDayChg, Long minAvgVol, Double minRvol,
            Double minTurnover, Double min1m, Double min3m, Double min4m, Double maxPb, Double minRs,
            boolean a10, boolean a20, boolean r20, boolean a21, boolean a50, boolean a200,
            Integer minPd, Double maxBar, boolean vcp, List<String> signals
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("universe_limit", 150);
        m.put("min_price", minPrice);
        m.put("max_price", maxPrice);
        m.put("min_day_change_pct", minDayChg);
        m.put("min_avg_vol_30d", minAvgVol);
        m.put("min_rvol_30d", minRvol);
        m.put("min_turnover_cr", minTurnover);
        m.put("min_perf_1m_pct", min1m);
        m.put("min_perf_3m_pct", min3m);
        m.put("min_rally_4m_pct", min4m);
        m.put("max_pullback_pct", maxPb);
        m.put("min_rs_score", minRs);
        m.put("max_dist_52w_high_pct", null);
        m.put("min_pct_above_52w_low", null);
        m.put("max_months_since_52w_high", null);
        m.put("above_10_sma", a10);
        m.put("above_20_sma", a20);
        m.put("sma_20_rising", r20);
        m.put("above_50_sma", false);
        m.put("above_200_sma", false);
        m.put("sma_50_above_200", false);
        m.put("sma_200_rising_3m", false);
        m.put("above_21_ema", a21);
        m.put("above_50_ema", a50);
        m.put("above_200_ema", a200);
        m.put("min_purple_dots_4m", minPd);
        m.put("max_last_bar_range_pct", maxBar);
        m.put("require_vcp_contraction", vcp);
        m.put("entry_signals", signals);
        m.put("signal_mode", "ANY");
        return m;
    }

    private static final String NSE_CACHE_DIR = System.getProperty("nse.csv.cache-dir", "./data/nse");

    private String fetchCsvWithFallback(String url, String fileName, int timeoutSeconds, int minLines, String expectedHeader) {
        java.nio.file.Path cachedPath = java.nio.file.Paths.get(NSE_CACHE_DIR, fileName);
        String classpathResource = "/nse/" + fileName;

        // 1. Try live NSE CSV (validate header + min line count before accepting/persisting)
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200 && isValidCsv(resp.body(), minLines, expectedHeader)) {
                persistCsvIfChanged(cachedPath, resp.body());
                return resp.body();
            }
            log.warn("NSE CSV live fetch {} invalid/blocked (HTTP {}), checking local cache/bundled {}", url, resp.statusCode(), fileName);
        } catch (Exception e) {
            log.warn("Could not fetch live NSE CSV {} ({}), checking local cache/bundled {}", url, e.getMessage(), fileName);
        }

        // 2. Fallback to previously saved local cache file on disk
        try {
            if (java.nio.file.Files.exists(cachedPath)) {
                String cachedBody = java.nio.file.Files.readString(cachedPath, StandardCharsets.UTF_8);
                if (isValidCsv(cachedBody, minLines, expectedHeader)) {
                    log.info("Loaded NSE CSV from local cache: {}", cachedPath.toAbsolutePath());
                    return cachedBody;
                }
            }
        } catch (Exception e) {
            log.warn("Could not read local cached NSE CSV {}: {}", cachedPath, e.getMessage());
        }

        // 3. Final fallback to bundled classpath CSV inside the application JAR
        try (var is = getClass().getResourceAsStream(classpathResource)) {
            if (is != null) {
                return new String(is.readAllBytes(), StandardCharsets.UTF_8);
            }
        } catch (Exception e) {
            log.warn("Could not read bundled NSE CSV {}: {}", classpathResource, e.getMessage());
        }
        return null;
    }

    private boolean isValidCsv(String body, int minLines, String expectedHeader) {
        if (body == null || body.isBlank()) return false;
        int firstNewline = body.indexOf('\n');
        String firstLine = firstNewline >= 0 ? body.substring(0, firstNewline) : body;
        if (!firstLine.toLowerCase().contains(expectedHeader.toLowerCase())) return false;
        long lineCount = body.lines().count();
        return lineCount >= minLines;
    }

    private void persistCsvIfChanged(java.nio.file.Path target, String body) {
        try {
            if (java.nio.file.Files.exists(target)) {
                String existing = java.nio.file.Files.readString(target, StandardCharsets.UTF_8);
                if (existing.equals(body)) {
                    return; // unchanged
                }
            }
            java.nio.file.Files.createDirectories(target.getParent());
            java.nio.file.Files.writeString(target, body, StandardCharsets.UTF_8);
            log.info("Updated local NSE CSV cache: {} ({} bytes)", target.toAbsolutePath(), body.getBytes(StandardCharsets.UTF_8).length);
        } catch (Exception e) {
            log.warn("Could not persist NSE CSV to {}: {}", target, e.getMessage());
        }
    }

    @jakarta.annotation.PostConstruct
    public void preloadUniverseAsync() {
        CompletableFuture.runAsync(() -> {
            try {
                ensureNseUniverseLoaded();
            } catch (Exception e) {
                log.warn("Async NSE universe preload failed: {}", e.getMessage());
            }
        });
    }

    private void parseIndexCsv(String csvBody, Map<String, StockMeta> target) {
        if (csvBody == null) return;
        String[] lines = csvBody.split("\\r?\\n");
        for (int i = 1; i < lines.length; i++) {
            String[] cols = lines[i].split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)", -1);
            if (cols.length >= 3) {
                String name = cols[0].replace("\"", "").trim();
                String sector = cols[1].replace("\"", "").trim();
                String sym = cols[2].replace("\"", "").trim().toUpperCase();
                if (!sym.isEmpty()) {
                    target.putIfAbsent(sym, new StockMeta(sym, name, sector));
                }
            }
        }
    }

    public int refreshNseUniverse() {
        return reloadNseUniverseInternal(true);
    }

    private void ensureNseUniverseLoaded() {
        reloadNseUniverseInternal(false);
    }

    private synchronized int reloadNseUniverseInternal(boolean force) {
        long now = System.currentTimeMillis();
        if (!force && nseUniverseLoaded && !dynamicNseUniverse.isEmpty() && (now - nseUniverseLoadedAtMs) < UNIVERSE_TTL_MS) {
            return dynamicNseUniverse.size();
        }

        Map<String, StockMeta> fresh = new LinkedHashMap<>();

        // 1. NIFTY 500 CSV (includes Company Name & Industry/Sector)
        parseIndexCsv(fetchCsvWithFallback(
                "https://archives.nseindia.com/content/indices/ind_nifty500list.csv",
                "ind_nifty500list.csv",
                5, 450, "Company Name"
        ), fresh);

        // 1b. NIFTY Total Market (750 stocks with Industry/Sector)
        parseIndexCsv(fetchCsvWithFallback(
                "https://archives.nseindia.com/content/indices/ind_niftytotalmarket_list.csv",
                "ind_niftytotalmarket_list.csv",
                5, 650, "Company Name"
        ), fresh);

        // 2. All NSE Equity List CSV (2000+ cash stocks, EQ/BE series)
        String allBody = fetchCsvWithFallback(
                "https://archives.nseindia.com/content/equities/EQUITY_L.csv",
                "EQUITY_L.csv",
                6, 1500, "SYMBOL"
        );
        if (allBody != null) {
            String[] lines = allBody.split("\\r?\\n");
            for (int i = 1; i < lines.length; i++) {
                String[] cols = lines[i].split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)", -1);
                if (cols.length >= 3) {
                    String sym = cols[0].replace("\"", "").trim().toUpperCase();
                    String name = cols[1].replace("\"", "").trim();
                    String series = cols[2].replace("\"", "").trim().toUpperCase();
                    if (!sym.isEmpty() && ("EQ".equals(series) || "BE".equals(series))) {
                        fresh.putIfAbsent(sym, new StockMeta(sym, name, null));
                    }
                }
            }
        }

        if (!fresh.isEmpty()) {
            dynamicNseUniverse.putAll(fresh);
            dynamicNseUniverse.keySet().retainAll(fresh.keySet());
            nseUniverseLoaded = true;
            nseUniverseLoadedAtMs = now;
        }
        log.info("Dynamic NSE universe loaded (force={}): {} symbols (refreshed at {})",
                force, dynamicNseUniverse.size(), Instant.ofEpochMilli(nseUniverseLoadedAtMs));
        return dynamicNseUniverse.size();
    }

    public List<Map<String, String>> searchUniverse(String q) {
        String query = q == null ? "" : q.trim().toLowerCase();
        if (query.isEmpty()) {
            return List.of();
        }
        ensureNseUniverseLoaded();
        var list = dynamicNseUniverse;
        if (list == null || list.isEmpty()) {
            log.warn("Global search for '{}' skipped: dynamicNseUniverse is empty (size=0)", query);
            return List.of();
        }

        List<Map<String, String>> results = list.values().parallelStream()
                .filter(s -> (s.symbol() != null && s.symbol().toLowerCase().contains(query))
                        || (s.name() != null && s.name().toLowerCase().contains(query)))
                .sorted((a, b) -> {
                    boolean aStarts = a.symbol() != null && a.symbol().toLowerCase().startsWith(query);
                    boolean bStarts = b.symbol() != null && b.symbol().toLowerCase().startsWith(query);
                    if (aStarts != bStarts) return aStarts ? -1 : 1;
                    return String.valueOf(a.symbol()).compareToIgnoreCase(String.valueOf(b.symbol()));
                })
                .limit(10)
                .<Map<String, String>>map(s -> Map.of(
                        "symbol", s.symbol() != null ? s.symbol() : "",
                        "companyName", s.name() != null ? s.name() : "",
                        "sector", s.sector() != null ? s.sector() : ""
                ))
                .toList();

        log.info("Global search '{}' -> {} match(es) out of {} symbols", query, results.size(), list.size());
        return results;
    }

    private List<StockMeta> resolveUniverse(int limit, List<String> customSymbols) {
        ensureNseUniverseLoaded();
        Map<String, StockMeta> ordered = new LinkedHashMap<>();

        if (customSymbols != null) {
            for (String raw : customSymbols) {
                if (raw == null || raw.isBlank()) continue;
                String sym = raw.trim().toUpperCase().replace(".NS", "");
                StockMeta dyn = dynamicNseUniverse.get(sym);
                ordered.putIfAbsent(sym, dyn != null ? dyn : new StockMeta(sym, sym, null));
            }
        }

        Map<String, Stock> dbStocks = new HashMap<>();
        try {
            for (Stock s : stockRepository.findAll()) {
                dbStocks.put(s.getSymbol().toUpperCase(), s);
            }
        } catch (Exception ignored) {
        }

        for (String sym : LIQUID_PRIORITY_SYMBOLS) {
            Stock st = dbStocks.get(sym);
            StockMeta dyn = dynamicNseUniverse.get(sym);
            ordered.putIfAbsent(sym, new StockMeta(
                    sym,
                    st != null ? st.getName() : (dyn != null ? dyn.name() : sym),
                    st != null ? st.getSector() : (dyn != null ? dyn.sector() : null)
            ));
        }
        for (Stock st : dbStocks.values()) {
            String sym = st.getSymbol().toUpperCase();
            ordered.putIfAbsent(sym, new StockMeta(sym, st.getName(), st.getSector()));
        }
        for (StockMeta dyn : dynamicNseUniverse.values()) {
            ordered.putIfAbsent(dyn.symbol(), dyn);
        }
        if (limit == 151 && (customSymbols == null || customSymbols.isEmpty())) {
            return ordered.values().stream().skip(50).limit(150).toList();
        }
        return ordered.values().stream().limit(Math.max(1, Math.min(limit, 2500))).toList();
    }

    private static String classifyCapCategory(double turnoverCr) {
        if (turnoverCr >= 200.0) return "Large";
        if (turnoverCr >= 40.0) return "Mid";
        if (turnoverCr >= 5.0) return "Small";
        return "Micro";
    }

    public Map<String, Object> getMarketEnvironment(int limit, boolean forceRefresh) {
        int clampedLimit = Math.max(50, Math.min(limit, 2500));
        List<StockMeta> universe = resolveUniverse(clampedLimit, null);
        List<String> symbols = universe.stream().map(StockMeta::symbol).toList();
        boolean fromCache = ensureMarketDataLoaded(symbols, forceRefresh, -1L);

        List<EvaluatedStock> evaluated = new ArrayList<>();
        for (StockMeta meta : universe) {
            List<OhlcvBar> bars = barsCache.get(meta.symbol());
            if (bars == null || bars.size() < 35) continue;
            EvaluatedStock ev = computeMetrics(meta, bars);
            if (ev != null) evaluated.add(ev);
        }

        int total = evaluated.size();
        long above20 = evaluated.stream().filter(e -> e.above20Sma).count();
        long above50 = evaluated.stream().filter(e -> e.above50Sma).count();
        long above200 = evaluated.stream().filter(e -> e.above200Sma).count();
        long near52wHigh = evaluated.stream().filter(e -> e.distFrom52wHighPct <= 25.0).count();
        long up50OffLow = evaluated.stream().filter(e -> e.pctAbove52wLow >= 50.0).count();
        long advancing = evaluated.stream().filter(e -> e.dayChangePct > 0).count();
        long declining = evaluated.stream().filter(e -> e.dayChangePct < 0).count();

        double pctAbove20 = total == 0 ? 0.0 : round1((above20 * 100.0) / total);
        double pctAbove50 = total == 0 ? 0.0 : round1((above50 * 100.0) / total);
        double pctAbove200 = total == 0 ? 0.0 : round1((above200 * 100.0) / total);
        double pctNear52wHigh = total == 0 ? 0.0 : round1((near52wHigh * 100.0) / total);
        double pctUp50OffLow = total == 0 ? 0.0 : round1((up50OffLow * 100.0) / total);

        Double idxClose = null;
        Double idxSma20 = null;
        Boolean idxAbove = null;
        if (indexBarsCache != null && indexBarsCache.size() >= 20) {
            int n = indexBarsCache.size();
            idxClose = round1(indexBarsCache.get(n - 1).getClose());
            double sum = 0.0;
            for (int i = n - 20; i < n; i++) sum += indexBarsCache.get(i).getClose();
            idxSma20 = round1(sum / 20.0);
            idxAbove = idxClose > idxSma20;
        }

        String regime = "NEUTRAL";
        String exposure = "40-60% Selective";
        if (pctAbove20 >= 55.0 && pctAbove200 >= 50.0 && Boolean.TRUE.equals(idxAbove)) {
            regime = "RISK-ON";
            exposure = "75-100% Aggressive";
        } else if (pctAbove20 < 35.0 || (pctAbove200 < 35.0 && Boolean.FALSE.equals(idxAbove))) {
            regime = "RISK-OFF";
            exposure = "0-25% Defensive / Cash";
        }

        Map<String, long[]> capCounts = new LinkedHashMap<>();
        for (String c : List.of("Large", "Mid", "Small", "Micro")) {
            capCounts.put(c, new long[]{0L, 0L});
        }
        Map<String, List<EvaluatedStock>> bySector = new LinkedHashMap<>();
        for (EvaluatedStock e : evaluated) {
            String cap = classifyCapCategory(e.turnoverCr);
            long[] arr = capCounts.get(cap);
            if (arr != null) {
                arr[0]++;
                if (e.above20Sma) arr[1]++;
            }
            if (e.sector != null && !e.sector.isBlank()) {
                bySector.computeIfAbsent(e.sector, k -> new ArrayList<>()).add(e);
            }
        }

        List<Map<String, Object>> capBreakdown = new ArrayList<>();
        for (var entry : capCounts.entrySet()) {
            long cnt = entry.getValue()[0];
            long abv20 = entry.getValue()[1];
            capBreakdown.add(Map.of(
                    "cap", entry.getKey(),
                    "count", cnt,
                    "pct_above_20_sma", cnt == 0 ? 0.0 : round1((abv20 * 100.0) / cnt)
            ));
        }

        List<Map<String, Object>> sectors = new ArrayList<>();
        for (var entry : bySector.entrySet()) {
            List<EvaluatedStock> list = entry.getValue();
            int sc = list.size();
            double avg1d = round1(list.stream().mapToDouble(x -> x.dayChangePct).average().orElse(0.0));
            double avg1w = round1(list.stream().mapToDouble(x -> x.perf1wPct).average().orElse(0.0));
            double avg1m = round1(list.stream().mapToDouble(x -> x.perf1mPct).average().orElse(0.0));
            double secAbv20 = round1((list.stream().filter(x -> x.above20Sma).count() * 100.0) / sc);
            sectors.add(Map.of(
                    "sector", entry.getKey(),
                    "count", sc,
                    "avg_1d_pct", avg1d,
                    "avg_1w_pct", avg1w,
                    "avg_1m_pct", avg1m,
                    "pct_above_20_sma", secAbv20
            ));
        }
        sectors.sort((a, b) -> Double.compare((Double) b.get("avg_1m_pct"), (Double) a.get("avg_1m_pct")));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("as_of_date", evaluated.isEmpty() ? LocalDate.now(IST).toString() : evaluated.get(0).asOfDate);
        out.put("from_cache", fromCache);
        out.put("total_evaluated", total);
        out.put("regime", regime);
        out.put("suggested_exposure", exposure);
        out.put("index_name", "NIFTY MIDCAP 50");
        out.put("index_close", idxClose);
        out.put("index_sma_20", idxSma20);
        out.put("index_above_20_sma", idxAbove);
        out.put("above_20_sma_count", above20);
        out.put("below_20_sma_count", total - above20);
        out.put("pct_above_20_sma", pctAbove20);
        out.put("above_50_sma_count", above50);
        out.put("pct_above_50_sma", pctAbove50);
        out.put("above_200_sma_count", above200);
        out.put("below_200_sma_count", total - above200);
        out.put("pct_above_200_sma", pctAbove200);
        out.put("pct_near_52w_high", pctNear52wHigh);
        out.put("pct_up_50_off_low", pctUp50OffLow);
        out.put("advancing_count", advancing);
        out.put("declining_count", declining);
        out.put("cap_breakdown", capBreakdown);
        out.put("sectors", sectors);
        return out;
    }

    public CustomScanResponse runCustomScan(CustomScanRequest req) {
        long scanSeq = activeScanSeq.incrementAndGet();
        int limit = req.getUniverseLimit() != null ? req.getUniverseLimit() : 150;
        boolean forceRefresh = Boolean.TRUE.equals(req.getForceRefresh());
        List<StockMeta> universe = resolveUniverse(limit, req.getCustomSymbols());
        List<String> symbols = universe.stream().map(StockMeta::symbol).toList();

        boolean fromCache = ensureMarketDataLoaded(symbols, forceRefresh, scanSeq);
        if (activeScanSeq.get() != scanSeq) {
            log.info("Scan #{} superseded while fetching; returning empty partial response early.", scanSeq);
            return CustomScanResponse.builder()
                    .totalScanned(0)
                    .totalMatched(0)
                    .fromCache(fromCache)
                    .cacheAgeMinutes(0.0)
                    .results(List.of())
                    .build();
        }
        double cacheAgeMinutes = cacheUpdatedAtMs > 0
                ? round1((System.currentTimeMillis() - cacheUpdatedAtMs) / 60000.0)
                : 0.0;

        List<EvaluatedStock> evaluated = new ArrayList<>();
        for (StockMeta meta : universe) {
            List<OhlcvBar> bars = barsCache.get(meta.symbol());
            if (bars == null || bars.size() < 35) continue;
            EvaluatedStock ev = computeMetrics(meta, bars);
            if (ev != null) evaluated.add(ev);
        }

        // Compute percentile RS Score (1..99)
        if (!evaluated.isEmpty()) {
            double[] sorted = evaluated.stream().mapToDouble(EvaluatedStock::rsRaw).sorted().toArray();
            for (EvaluatedStock ev : evaluated) {
                int rankCount = 0;
                for (double v : sorted) {
                    if (v <= ev.rsRaw) rankCount++;
                }
                double pct = ((double) rankCount / sorted.length) * 99.0;
                ev.rsScore = round1(Math.max(1.0, Math.min(99.0, pct)));
            }
        }

        int totalEval = evaluated.size();
        double pctAbove20 = totalEval == 0 ? 0.0
                : round1((evaluated.stream().filter(e -> e.above20Sma).count() * 100.0) / totalEval);
        double pctAbove200 = totalEval == 0 ? 0.0
                : round1((evaluated.stream().filter(e -> e.above200Ema).count() * 100.0) / totalEval);
        String asOfDate = evaluated.isEmpty()
                ? LocalDate.now(IST).toString()
                : evaluated.get(0).asOfDate;

        Double idxClose = null;
        Double idxSma20 = null;
        Boolean idxAbove = null;
        if (indexBarsCache != null && indexBarsCache.size() >= 20) {
            int n = indexBarsCache.size();
            idxClose = round1(indexBarsCache.get(n - 1).getClose());
            double sum = 0.0;
            for (int i = n - 20; i < n; i++) sum += indexBarsCache.get(i).getClose();
            idxSma20 = round1(sum / 20.0);
            idxAbove = idxClose > idxSma20;
        }

        // Apply filters
        List<CustomScanStockResult> matched = new ArrayList<>();
        Set<String> reqSignals = req.getEntrySignals() != null ? new HashSet<>(req.getEntrySignals()) : Set.of();
        boolean matchAll = "ALL".equalsIgnoreCase(req.getSignalMode());

        String capFilter = req.getCapFilter() != null ? req.getCapFilter().trim() : "ALL";
        boolean filterByCap = !capFilter.isEmpty() && !"ALL".equalsIgnoreCase(capFilter);

        for (EvaluatedStock e : evaluated) {
            String capCategory = classifyCapCategory(e.turnoverCr);
            if (filterByCap && !capCategory.equalsIgnoreCase(capFilter)) continue;
            if (req.getMinPrice() != null && e.close < req.getMinPrice()) continue;
            if (req.getMaxPrice() != null && e.close > req.getMaxPrice()) continue;
            if (req.getMinDayChangePct() != null && e.dayChangePct < req.getMinDayChangePct()) continue;
            if (req.getMinAvgVol30d() != null && e.avgVol30d < req.getMinAvgVol30d()) continue;
            if (req.getMinRvol30d() != null && e.rvol30d < req.getMinRvol30d()) continue;
            if (req.getMinTurnoverCr() != null && e.turnoverCr < req.getMinTurnoverCr()) continue;
            if (req.getMinPerf1mPct() != null && e.perf1mPct < req.getMinPerf1mPct()) continue;
            if (req.getMinPerf3mPct() != null && e.perf3mPct < req.getMinPerf3mPct()) continue;
            if (req.getMinRally4mPct() != null && e.rally4mPct < req.getMinRally4mPct()) continue;
            if (req.getMaxPullbackPct() != null && e.pullbackPct > req.getMaxPullbackPct()) continue;
            if (req.getMinRsScore() != null && e.rsScore < req.getMinRsScore()) continue;
            if (req.getMaxDist52wHighPct() != null && e.distFrom52wHighPct > req.getMaxDist52wHighPct()) continue;
            if (req.getMinPctAbove52wLow() != null && e.pctAbove52wLow < req.getMinPctAbove52wLow()) continue;
            if (req.getMaxMonthsSince52wHigh() != null && e.monthsSince52wHigh > req.getMaxMonthsSince52wHigh()) continue;

            if (Boolean.TRUE.equals(req.getAbove10Sma()) && !e.above10Sma) continue;
            if (Boolean.TRUE.equals(req.getAbove20Sma()) && !e.above20Sma) continue;
            if (Boolean.TRUE.equals(req.getSma20Rising()) && !e.sma20Rising) continue;
            if (Boolean.TRUE.equals(req.getAbove50Sma()) && !e.above50Sma) continue;
            if (Boolean.TRUE.equals(req.getAbove200Sma()) && !e.above200Sma) continue;
            if (Boolean.TRUE.equals(req.getSma50Above200()) && !e.sma50Above200) continue;
            if (Boolean.TRUE.equals(req.getSma200Rising3m()) && !e.sma200Rising3m) continue;
            if (Boolean.TRUE.equals(req.getAbove21Ema()) && !e.above21Ema) continue;
            if (Boolean.TRUE.equals(req.getAbove50Ema()) && !e.above50Ema) continue;
            if (Boolean.TRUE.equals(req.getAbove200Ema()) && !e.above200Ema) continue;

            if (req.getMinPurpleDots4m() != null && e.purpleDots4m < req.getMinPurpleDots4m()) continue;
            if (req.getMaxLastBarRangePct() != null && e.lastBarRangePct > req.getMaxLastBarRangePct()) continue;
            if (Boolean.TRUE.equals(req.getRequireVcpContraction()) && !e.vcpContracting) continue;

            if (!reqSignals.isEmpty()) {
                Set<String> stockSigs = new HashSet<>(e.entrySignals);
                if (matchAll) {
                    if (!stockSigs.containsAll(reqSignals)) continue;
                } else {
                    boolean any = reqSignals.stream().anyMatch(stockSigs::contains);
                    if (!any) continue;
                }
            }

            matched.add(CustomScanStockResult.builder()
                    .symbol(e.symbol)
                    .companyName(e.companyName)
                    .sector(e.sector)
                    .capCategory(capCategory)
                    .close(e.close)
                    .dayChangePct(e.dayChangePct)
                    .volume(e.volume)
                    .avgVol30d(e.avgVol30d)
                    .rvol30d(e.rvol30d)
                    .turnoverCr(e.turnoverCr)
                    .perf1wPct(e.perf1wPct)
                    .perf1mPct(e.perf1mPct)
                    .perf3mPct(e.perf3mPct)
                    .rally4mPct(e.rally4mPct)
                    .pullbackPct(e.pullbackPct)
                    .rsScore(e.rsScore)
                    .distFrom52wHighPct(e.distFrom52wHighPct)
                    .pctAbove52wLow(e.pctAbove52wLow)
                    .monthsSince52wHigh(e.monthsSince52wHigh)
                    .purpleDots4m(e.purpleDots4m)
                    .lastBarRangePct(e.lastBarRangePct)
                    .above10Sma(e.above10Sma)
                    .above20Sma(e.above20Sma)
                    .sma20Rising(e.sma20Rising)
                    .above50Sma(e.above50Sma)
                    .above200Sma(e.above200Sma)
                    .sma50Above200(e.sma50Above200)
                    .sma200Rising3m(e.sma200Rising3m)
                    .above21Ema(e.above21Ema)
                    .above50Ema(e.above50Ema)
                    .above200Ema(e.above200Ema)
                    .vcpContracting(e.vcpContracting)
                    .suggestedSlPct(e.suggestedSlPct)
                    .posSize1pctRisk(e.posSize1pctRisk)
                    .entrySignals(e.entrySignals)
                    .build());
        }

        matched.sort(Comparator.comparingDouble(CustomScanStockResult::getRsScore)
                .thenComparingDouble(CustomScanStockResult::getRvol30d)
                .reversed());

        return CustomScanResponse.builder()
                .totalScanned(totalEval)
                .totalMatched(matched.size())
                .fromCache(fromCache)
                .cacheAgeMinutes(cacheAgeMinutes)
                .marketEnvironment(MarketEnvironmentSummary.builder()
                        .indexClose(idxClose)
                        .indexSma20(idxSma20)
                        .indexAbove20Sma(idxAbove)
                        .pctAbove20Sma(pctAbove20)
                        .pctAbove200Ema(pctAbove200)
                        .totalEvaluated(totalEval)
                        .asOfDate(asOfDate)
                        .build())
                .results(matched)
                .build();
    }

    public List<CandlePoint> getQuickCandles(String rawSymbol, int days) {
        return getQuickCandles(rawSymbol, days, "1d");
    }

    public List<CandlePoint> getQuickCandles(String rawSymbol, int days, String rawInterval) {
        String sym = rawSymbol.trim().toUpperCase().replace(".NS", "");
        String interval = rawInterval == null ? "1d" : rawInterval.trim().toLowerCase();
        String yahooInterval = switch (interval) {
            case "1m", "5m", "15m", "1wk", "1mo" -> interval;
            case "1h", "60m" -> "60m";
            default -> "1d";
        };
        String yahooRange = switch (yahooInterval) {
            case "1m" -> "5d";
            case "5m", "15m" -> "1mo";
            case "60m" -> "3mo";
            case "1wk" -> "5y";
            case "1mo" -> "10y";
            default -> "2y";
        };

        List<OhlcvBar> bars;
        if ("1d".equals(yahooInterval)) {
            bars = barsCache.get(sym);
            String todayStr = LocalDate.now(IST).toString();
            boolean missingToday = bars == null || bars.isEmpty()
                    || (!bars.get(bars.size() - 1).getDate().equals(todayStr)
                        && (System.currentTimeMillis() - cacheUpdatedAtMs) > 120_000L);
            if (missingToday) {
                List<OhlcvBar> fresh = fetchYahooChart(sym + ".NS", yahooRange, yahooInterval);
                if (fresh != null && fresh.size() >= 25) {
                    bars = fresh;
                    barsCache.put(sym, fresh);
                }
            }
        } else {
            bars = fetchYahooChart(sym + ".NS", yahooRange, yahooInterval);
        }
        if (bars == null || bars.isEmpty()) return List.of();

        int n = bars.size();
        double[] close = bars.stream().mapToDouble(OhlcvBar::getClose).toArray();
        double[] sma10 = sma(close, 10);
        double[] sma20 = sma(close, 20);
        double[] sma50 = sma(close, 50);
        double[] sma200 = sma(close, 200);
        double[] ema10 = ema(close, 10);
        double[] ema20 = ema(close, 20);
        double[] ema21 = ema(close, 21);
        double[] ema50 = ema(close, 50);
        double[] ema200 = ema(close, 200);

        int start = Math.max(0, n - days);
        List<CandlePoint> points = new ArrayList<>();
        for (int i = start; i < n; i++) {
            OhlcvBar b = bars.get(i);
            double prevClose = i > 0 ? close[i - 1] : b.getClose();
            double pct = prevClose > 0 ? ((b.getClose() - prevClose) / prevClose) * 100.0 : 0.0;
            boolean pd = Math.abs(pct) >= 5.0 && b.getVolume() >= 500_000L;
            points.add(CandlePoint.builder()
                    .date(b.getDate())
                    .open(round2(b.getOpen()))
                    .high(round2(b.getHigh()))
                    .low(round2(b.getLow()))
                    .close(round2(b.getClose()))
                    .volume(b.getVolume())
                    .dayChangePct(round2(pct))
                    .purpleDot(pd)
                    .sma10(Double.isNaN(sma10[i]) ? null : round2(sma10[i]))
                    .sma20(Double.isNaN(sma20[i]) ? null : round2(sma20[i]))
                    .sma50(Double.isNaN(sma50[i]) ? null : round2(sma50[i]))
                    .sma200(Double.isNaN(sma200[i]) ? null : round2(sma200[i]))
                    .ema10(round2(ema10[i]))
                    .ema20(round2(ema20[i]))
                    .ema21(round2(ema21[i]))
                    .ema50(round2(ema50[i]))
                    .ema200(i >= 180 ? round2(ema200[i]) : null)
                    .build());
        }
        return points;
    }

    private boolean ensureMarketDataLoaded(List<String> symbols, boolean forceRefresh, long scanSeq) {
        long now = System.currentTimeMillis();
        boolean cacheFresh = cacheUpdatedAtMs > 0 && (now - cacheUpdatedAtMs) < CACHE_TTL_MS && indexBarsCache != null;
        List<String> missing = symbols.stream().filter(s -> !barsCache.containsKey(s)).toList();

        if (!forceRefresh && cacheFresh && missing.isEmpty()) {
            return true;
        }

        List<String> toFetch = (forceRefresh || !cacheFresh) ? symbols : missing;
        log.info("Fetching live NSE OHLCV via Yahoo Finance for {} symbols (scanSeq={})...", toFetch.size(), scanSeq);

        List<CompletableFuture<Void>> awaited = new ArrayList<>(toFetch.size() + 1);
        for (String sym : toFetch) {
            if (scanSeq > 0 && activeScanSeq.get() != scanSeq) {
                log.info("Scan #{} superseded before queuing remaining symbols.", scanSeq);
                return false;
            }
            CompletableFuture<Void> fut = inFlightFetches.computeIfAbsent(sym, k ->
                    CompletableFuture.runAsync(() -> {
                        try {
                            if (scanSeq > 0 && activeScanSeq.get() != scanSeq) return;
                            List<OhlcvBar> bars = fetchYahooChart(sym + ".NS", "2y");
                            if (bars != null && bars.size() >= 25) {
                                barsCache.put(sym, bars);
                            }
                        } finally {
                            inFlightFetches.remove(sym);
                        }
                    }, yahooPool)
            );
            awaited.add(fut);
        }

        if (forceRefresh || indexBarsCache == null || !cacheFresh) {
            CompletableFuture<Void> idxFut = inFlightFetches.computeIfAbsent("^NSEMDCP50", k ->
                    CompletableFuture.runAsync(() -> {
                        try {
                            List<OhlcvBar> idx = fetchYahooChart("^NSEMDCP50", "6mo");
                            if (idx != null && !idx.isEmpty()) {
                                indexBarsCache = idx;
                            }
                        } finally {
                            inFlightFetches.remove("^NSEMDCP50");
                        }
                    }, yahooPool)
            );
            awaited.add(idxFut);
        }

        for (CompletableFuture<Void> f : awaited) {
            if (scanSeq > 0 && activeScanSeq.get() != scanSeq) {
                log.info("Scan #{} superseded by newer scan #{}; stopping wait.", scanSeq, activeScanSeq.get());
                return false;
            }
            if (Thread.currentThread().isInterrupted()) {
                return false;
            }
            try {
                f.get(25, TimeUnit.SECONDS);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                return false;
            } catch (Exception ignored) {
            }
        }
        cacheUpdatedAtMs = System.currentTimeMillis();
        return false;
    }

    private List<OhlcvBar> fetchYahooChart(String yahooTicker, String range) {
        return fetchYahooChart(yahooTicker, range, "1d");
    }

    private List<OhlcvBar> fetchYahooChart(String yahooTicker, String range, String interval) {
        try {
            String encoded = URLEncoder.encode(yahooTicker, StandardCharsets.UTF_8);
            String url = "https://query1.finance.yahoo.com/v8/finance/chart/" + encoded + "?range=" + range + "&interval=" + interval;
            boolean isIntraday = interval.endsWith("m") && !"1mo".equals(interval);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(10))
                    .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) return null;

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode result = root.path("chart").path("result");
            if (!result.isArray() || result.isEmpty()) return null;

            JsonNode r0 = result.get(0);
            JsonNode timestamps = r0.path("timestamp");
            JsonNode quote = r0.path("indicators").path("quote").get(0);
            if (!timestamps.isArray() || quote == null) return null;

            JsonNode opens = quote.path("open");
            JsonNode highs = quote.path("high");
            JsonNode lows = quote.path("low");
            JsonNode closes = quote.path("close");
            JsonNode volumes = quote.path("volume");

            List<OhlcvBar> bars = new ArrayList<>();
            for (int i = 0; i < timestamps.size(); i++) {
                JsonNode cNode = closes.get(i);
                if (cNode == null || cNode.isNull()) continue;
                double c = cNode.asDouble();
                if (c <= 0) continue;

                double o = opens.get(i) != null && !opens.get(i).isNull() ? opens.get(i).asDouble() : c;
                double h = highs.get(i) != null && !highs.get(i).isNull() ? highs.get(i).asDouble() : c;
                double l = lows.get(i) != null && !lows.get(i).isNull() ? lows.get(i).asDouble() : c;
                long v = volumes.get(i) != null && !volumes.get(i).isNull() ? volumes.get(i).asLong() : 0L;

                long ts = timestamps.get(i).asLong();
                var zdt = Instant.ofEpochSecond(ts).atZone(IST);
                String dateStr = isIntraday
                        ? String.format("%02d-%02d %02d:%02d", zdt.getMonthValue(), zdt.getDayOfMonth(), zdt.getHour(), zdt.getMinute())
                        : zdt.toLocalDate().toString();
                bars.add(OhlcvBar.builder().date(dateStr).open(o).high(h).low(l).close(c).volume(v).build());
            }

            // Ensure latest trading day's candle is included from Yahoo meta if daily bar lags
            if (!isIntraday && "1d".equals(interval)) {
                JsonNode meta = r0.path("meta");
                long regTime = meta.path("regularMarketTime").asLong(0L);
                double regPrice = meta.path("regularMarketPrice").asDouble(0.0);
                if (regTime > 0 && regPrice > 0) {
                    String regDate = Instant.ofEpochSecond(regTime).atZone(IST).toLocalDate().toString();
                    String lastDate = bars.isEmpty() ? "" : bars.get(bars.size() - 1).getDate();
                    if (lastDate.compareTo(regDate) < 0) {
                        double regOpen = meta.path("regularMarketOpen").asDouble(0.0);
                        if (regOpen <= 0) regOpen = regPrice;
                        double regHigh = meta.path("regularMarketDayHigh").asDouble(regPrice);
                        double regLow = meta.path("regularMarketDayLow").asDouble(regPrice);
                        long regVol = meta.path("regularMarketVolume").asLong(0L);
                        bars.add(OhlcvBar.builder()
                                .date(regDate)
                                .open(regOpen)
                                .high(Math.max(regHigh, Math.max(regOpen, regPrice)))
                                .low(regLow > 0 ? Math.min(regLow, Math.min(regOpen, regPrice)) : Math.min(regOpen, regPrice))
                                .close(regPrice)
                                .volume(regVol)
                                .build());
                    }
                }
            }
            return bars;
        } catch (Exception e) {
            return null;
        }
    }

    private EvaluatedStock computeMetrics(StockMeta meta, List<OhlcvBar> bars) {
        int n = bars.size();
        double[] close = new double[n];
        double[] open = new double[n];
        double[] high = new double[n];
        double[] low = new double[n];
        double[] vol = new double[n];
        for (int i = 0; i < n; i++) {
            OhlcvBar b = bars.get(i);
            close[i] = b.getClose();
            open[i] = b.getOpen();
            high[i] = b.getHigh();
            low[i] = b.getLow();
            vol[i] = b.getVolume();
        }

        double[] sma10 = sma(close, 10);
        double[] sma20 = sma(close, 20);
        double[] sma50 = sma(close, 50);
        double[] sma200 = sma(close, 200);
        double[] ema21 = ema(close, 21);
        double[] ema50 = ema(close, 50);
        double[] ema200 = ema(close, 200);

        int last = n - 1;
        double cVal = close[last];
        double prevClose = close[last - 1];
        double dayChg = round2(((cVal - prevClose) / prevClose) * 100.0);

        // 52-Week (~252 trading days) High, Low & latest 52W High recency
        int w52Start = Math.max(0, n - 252);
        double high52w = 0.0;
        double low52w = Double.MAX_VALUE;
        int high52wIdx = w52Start;
        for (int i = w52Start; i < n; i++) {
            if (high[i] >= high52w) {
                high52w = high[i];
                high52wIdx = i;
            }
            if (low[i] > 0 && low[i] < low52w) {
                low52w = low[i];
            }
        }
        double distFrom52wHighPct = high52w > 0 ? round1(((high52w - cVal) / high52w) * 100.0) : 0.0;
        double pctAbove52wLow = (low52w > 0 && low52w < Double.MAX_VALUE) ? round1(((cVal - low52w) / low52w) * 100.0) : 0.0;
        double monthsSince52wHigh = round1((last - high52wIdx) / 21.0);

        long lastVol = Math.round(vol[last]);
        int vStart = Math.max(0, n - 30);
        double avgVol30 = 0.0;
        double avgTurnover = 0.0;
        for (int i = vStart; i < n; i++) {
            avgVol30 += vol[i];
            avgTurnover += close[i] * vol[i];
        }
        int vCnt = n - vStart;
        avgVol30 /= vCnt;
        double turnoverCr = round2((avgTurnover / vCnt) / 1e7);
        double rvol30 = avgVol30 > 0 ? round2(lastVol / avgVol30) : 0.0;

        // 4M (~85 trading days) rally & pullback & purple dots
        int w4Start = Math.max(0, n - 85);
        double low4m = Double.MAX_VALUE;
        int low4mIdx = w4Start;
        double high4m = 0.0;
        int purpleDots4m = 0;

        for (int i = w4Start; i < n; i++) {
            if (low[i] < low4m) {
                low4m = low[i];
                low4mIdx = i;
            }
            if (high[i] > high4m) {
                high4m = high[i];
            }
            if (i > 0 && close[i - 1] > 0) {
                double pct = ((close[i] - close[i - 1]) / close[i - 1]) * 100.0;
                if (Math.abs(pct) >= 5.0 && vol[i] >= 500_000) purpleDots4m++;
            }
        }
        double peakAfterLow = cVal;
        for (int i = low4mIdx; i < n; i++) {
            if (high[i] > peakAfterLow) peakAfterLow = high[i];
        }
        double rally4mPct = low4m > 0 ? round1(((peakAfterLow - low4m) / low4m) * 100.0) : 0.0;
        double pullbackPct = high4m > 0 ? round1(((high4m - cVal) / high4m) * 100.0) : 0.0;

        double c3m = close[Math.max(0, n - 63)];
        double c1m = close[Math.max(0, n - 21)];
        double ret3m = c3m > 0 ? ((cVal - c3m) / c3m) * 100.0 : 0.0;
        double ret1m = c1m > 0 ? ((cVal - c1m) / c1m) * 100.0 : 0.0;
        double rsRaw = 0.6 * ret3m + 0.4 * ret1m;

        double lastBarRange = low[last] > 0 ? round2(((high[last] - low[last]) / low[last]) * 100.0) : 0.0;
        double s10 = !Double.isNaN(sma10[last]) ? sma10[last] : cVal;
        double s20 = !Double.isNaN(sma20[last]) ? sma20[last] : cVal;
        double s20Prev5 = last >= 5 && !Double.isNaN(sma20[last - 5]) ? sma20[last - 5] : s20;
        double s50 = !Double.isNaN(sma50[last]) ? sma50[last] : cVal;
        double s200 = !Double.isNaN(sma200[last]) ? sma200[last] : Arrays.stream(close).average().orElse(cVal);
        double s200Prev3m = (last >= 63 && !Double.isNaN(sma200[last - 63]))
                ? sma200[last - 63]
                : (last >= 21 && !Double.isNaN(sma200[last - 21]) ? sma200[last - 21] : s200);
        double e21 = ema21[last];
        double e50 = ema50[last];
        double e200 = n >= 180 ? ema200[last] : Arrays.stream(close).average().orElse(cVal);

        boolean above10 = cVal > s10;
        boolean above20 = cVal > s20;
        boolean sma20Rising = s20 > s20Prev5;
        boolean above50Sma = cVal > s50;
        boolean above200Sma = cVal > s200;
        boolean sma50Above200 = s50 > s200;
        boolean sma200Rising3m = !Double.isNaN(sma200[last]) && (s200 > s200Prev3m)
                && (last < 63 || Double.isNaN(sma200[last - 63]) || sma200[last - 21] >= sma200[last - 63] * 0.999);
        boolean above21 = cVal > e21;
        boolean above50 = cVal > e50;
        boolean above200 = cVal > e200;

        // VCP Contraction
        double rLast3 = avgRangePct(high, low, Math.max(0, n - 3), n);
        double rPrev5 = n >= 10 ? avgRangePct(high, low, n - 8, n - 3) : lastBarRange;
        boolean insideBar = high[last] <= high[last - 1] && low[last] >= low[last - 1];
        boolean volDrying = lastVol < avgVol30;
        boolean vcpContracting = (rLast3 < rPrev5 * 0.75 && lastBarRange <= 4.5)
                || (insideBar && lastBarRange <= 4.0 && volDrying);

        // 8 Entry Signals
        List<String> signals = new ArrayList<>();
        double prev60Hi = maxSlice(high, Math.max(0, n - 61), last);
        if (cVal >= prev60Hi * 0.995 && dayChg > 1.5 && rvol30 >= 1.3) {
            signals.add("STANDARD_BREAKOUT");
        }

        double boxHi = maxSlice(high, Math.max(0, n - 8), last);
        double boxLo = minSlice(low, Math.max(0, n - 8), last);
        double boxPct = boxLo > 0 ? ((boxHi - boxLo) / boxLo) * 100.0 : 99.0;
        boolean near2150 = Math.abs(cVal - e21) / e21 <= 0.06 || Math.abs(cVal - e50) / e50 <= 0.06;
        if (cVal < prev60Hi * 0.98 && boxPct <= 7.0 && near2150 && (cVal > boxHi || (lastBarRange <= 3.0 && volDrying))) {
            signals.add("PIVOT_BREAKOUT");
        }

        boolean nearEma = (Math.abs(low[last] - e21) / e21 <= 0.03) || (Math.abs(low[last] - e50) / e50 <= 0.035);
        if (rally4mPct >= 20.0 && nearEma && close[last] > open[last] && dayChg >= 0.3 && (above21 || above50)) {
            signals.add("PULLBACK_EMA");
        }

        boolean dipped21 = false;
        boolean dipped50 = false;
        for (int i = Math.max(0, n - 5); i < last; i++) {
            if (close[i] < ema21[i]) dipped21 = true;
            if (close[i] < ema50[i]) dipped50 = true;
        }
        if (((dipped21 && above21) || (dipped50 && above50)) && dayChg > 0.5) {
            signals.add("SHAKEOUT");
        }

        double gapToday = prevClose > 0 ? ((open[last] - prevClose) / prevClose) * 100.0 : 0.0;
        double gapPrev = last >= 2 && close[last - 2] > 0 ? ((open[last - 1] - close[last - 2]) / close[last - 2]) * 100.0 : 0.0;
        if ((gapToday >= 3.0 && cVal >= low[last]) || (gapPrev >= 3.0 && cVal >= low[last - 1])) {
            signals.add("GAP_UP");
        }

        double openLowDiff = low[last] > 0 ? ((open[last] - low[last]) / low[last]) * 100.0 : 99.0;
        if (gapToday >= 0.2 && openLowDiff <= 1.0 && cVal > high[last - 1]) {
            signals.add("STRONG_START");
        }

        double prev21Hi = maxSlice(high, Math.max(0, n - 22), last);
        if (cVal > prev21Hi) {
            signals.add("ONE_MONTH_HIGH");
        }

        boolean fourRed = n >= 4;
        if (fourRed) {
            for (int i = n - 4; i < n; i++) {
                if (close[i] >= open[i]) {
                    fourRed = false;
                    break;
                }
            }
        }
        double stretchBelow20 = s20 > 0 ? ((s20 - cVal) / s20) * 100.0 : 0.0;
        if (fourRed && stretchBelow20 >= 15.0) {
            signals.add("CLIMAX_REVERSAL");
        }

        double lodSl = ((cVal - low[last]) / cVal) * 100.0;
        double suggestedSl = round1(Math.min(Math.max(lodSl, 2.0), 6.0));
        double posSize = round1(Math.min(100.0 / suggestedSl, 35.0));

        EvaluatedStock ev = new EvaluatedStock();
        ev.symbol = meta.symbol();
        ev.companyName = meta.name();
        ev.sector = meta.sector();
        ev.close = round2(cVal);
        ev.dayChangePct = dayChg;
        ev.volume = lastVol;
        ev.avgVol30d = Math.round(avgVol30);
        ev.rvol30d = rvol30;
        ev.turnoverCr = turnoverCr;
        double prev5 = bars.get(Math.max(0, bars.size() - 6)).getClose();
        double ret1w = prev5 > 0 ? ((cVal - prev5) / prev5) * 100.0 : 0.0;
        ev.perf1wPct = round1(ret1w);
        ev.perf1mPct = round1(ret1m);
        ev.perf3mPct = round1(ret3m);
        ev.rally4mPct = rally4mPct;
        ev.pullbackPct = pullbackPct;
        ev.rsRaw = rsRaw;
        ev.distFrom52wHighPct = distFrom52wHighPct;
        ev.pctAbove52wLow = pctAbove52wLow;
        ev.monthsSince52wHigh = monthsSince52wHigh;
        ev.purpleDots4m = purpleDots4m;
        ev.lastBarRangePct = lastBarRange;
        ev.above10Sma = above10;
        ev.above20Sma = above20;
        ev.sma20Rising = sma20Rising;
        ev.above50Sma = above50Sma;
        ev.above200Sma = above200Sma;
        ev.sma50Above200 = sma50Above200;
        ev.sma200Rising3m = sma200Rising3m;
        ev.above21Ema = above21;
        ev.above50Ema = above50;
        ev.above200Ema = above200;
        ev.vcpContracting = vcpContracting;
        ev.suggestedSlPct = suggestedSl;
        ev.posSize1pctRisk = posSize;
        ev.entrySignals = signals;
        ev.asOfDate = bars.get(last).getDate();
        return ev;
    }

    private double[] sma(double[] data, int period) {
        double[] out = new double[data.length];
        double sum = 0.0;
        for (int i = 0; i < data.length; i++) {
            sum += data[i];
            if (i >= period) sum -= data[i - period];
            out[i] = i >= period - 1 ? sum / period : Double.NaN;
        }
        return out;
    }

    private double[] ema(double[] data, int period) {
        double[] out = new double[data.length];
        double k = 2.0 / (period + 1.0);
        out[0] = data[0];
        for (int i = 1; i < data.length; i++) {
            out[i] = (data[i] * k) + (out[i - 1] * (1.0 - k));
        }
        return out;
    }

    private double avgRangePct(double[] high, double[] low, int from, int to) {
        double sum = 0.0;
        int cnt = 0;
        for (int i = from; i < to; i++) {
            if (low[i] > 0) {
                sum += ((high[i] - low[i]) / low[i]) * 100.0;
                cnt++;
            }
        }
        return cnt > 0 ? sum / cnt : 0.0;
    }

    private double maxSlice(double[] arr, int from, int to) {
        double max = 0.0;
        for (int i = from; i < to; i++) {
            if (arr[i] > max) max = arr[i];
        }
        return max;
    }

    private double minSlice(double[] arr, int from, int to) {
        double min = Double.MAX_VALUE;
        for (int i = from; i < to; i++) {
            if (arr[i] < min) min = arr[i];
        }
        return min == Double.MAX_VALUE ? 0.0 : min;
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private record StockMeta(String symbol, String name, String sector) {}

    private static class EvaluatedStock {
        String symbol, companyName, sector, asOfDate;
        double close, dayChangePct, rvol30d, turnoverCr, perf1wPct, perf1mPct, perf3mPct, rally4mPct, pullbackPct;
        double rsRaw, rsScore, distFrom52wHighPct, pctAbove52wLow, monthsSince52wHigh;
        double lastBarRangePct, suggestedSlPct, posSize1pctRisk;
        long volume, avgVol30d;
        int purpleDots4m;
        boolean above10Sma, above20Sma, sma20Rising, above50Sma, above200Sma, sma50Above200, sma200Rising3m;
        boolean above21Ema, above50Ema, above200Ema, vcpContracting;
        List<String> entrySignals;

        double rsRaw() {
            return rsRaw;
        }
    }
}

