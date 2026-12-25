package com.nifty.screener.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@Slf4j
public class LiveMarketNewsService {

    private static final long CACHE_TTL_MS = 60L * 60L * 1000L; // 1 hour

    private static final String US_SENTIMENT_RSS_1D =
            "https://news.google.com/rss/search?q=US+stock+market+Wall+Street+S%26P+500+Nasdaq+Fed+sentiment+when:1d&hl=en-US&gl=US&ceid=US:en";
    private static final String US_SENTIMENT_RSS_3D =
            "https://news.google.com/rss/search?q=US+stock+market+Wall+Street+S%26P+500+Nasdaq+Fed+sentiment+when:3d&hl=en-US&gl=US&ceid=US:en";
    private static final String INDIA_STOCKS_RSS_1D =
            "https://news.google.com/rss/search?q=(Nifty+OR+Sensex+OR+RBI+OR+SEBI+OR+FII+OR+DII+OR+earnings+OR+verdict)+Indian+stock+market+when:1d&hl=en-IN&gl=IN&ceid=IN:en";
    private static final String INDIA_STOCKS_RSS_3D =
            "https://news.google.com/rss/search?q=(Nifty+OR+Sensex+OR+RBI+OR+SEBI+OR+FII+OR+DII+OR+earnings+OR+verdict)+Indian+stock+market+when:3d&hl=en-IN&gl=IN&ceid=IN:en";

    private static final String[] HIGH_IMPACT_KEYWORDS = {
            "rbi", "sebi", "fed", "rate cut", "rate hike", "interest rate", "inflation", "cpi", "gdp",
            "budget", "fii", "dii", "fpi", "nifty", "sensex", "earnings", "results", "profit",
            "crash", "surge", "rally", "record high", "tariff", "verdict", "supreme court", "order win",
            "ipo", "rupee", "crude oil", "dow", "nasdaq", "s&p 500", "wall street", "us market", "guidance"
    };

    private static final String[] TRUSTED_SOURCES = {
            "economic times", "moneycontrol", "livemint", "mint", "business standard", "cnbc",
            "reuters", "bloomberg", "financial express", "ndtv profit", "yahoo finance", "wsj",
            "marketwatch", "barron", "hindu businessline", "pti"
    };

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private volatile List<NewsHeadline> cachedHeadlines = List.of();
    private volatile long cacheUpdatedAtMs = 0L;

    public record NewsHeadline(
            int rank,
            String sector,
            String title,
            String summary,
            String fullContent,
            String sentiment,
            String source,
            String link,
            String timestamp
    ) {}

    private record ScoredCandidate(NewsHeadline headline, double score, Instant publishedAt) {}

    public List<NewsHeadline> fetchTop5LiveNews() {
        return fetchTop5LiveNews(false);
    }

    public synchronized List<NewsHeadline> fetchTop5LiveNews(boolean forceRefresh) {
        long now = System.currentTimeMillis();
        if (!forceRefresh && !cachedHeadlines.isEmpty() && (now - cacheUpdatedAtMs) < CACHE_TTL_MS) {
            return cachedHeadlines;
        }

        List<NewsHeadline> results = new ArrayList<>();

        // #1: Highest-impact & freshest US Market Sentiment headline
        List<NewsHeadline> usItems = fetchRankedRss(US_SENTIMENT_RSS_1D, "US MARKET", 1, 1);
        if (usItems.isEmpty()) {
            usItems = fetchRankedRss(US_SENTIMENT_RSS_3D, "US MARKET", 1, 1);
        }
        if (!usItems.isEmpty()) {
            results.add(usItems.get(0));
        } else {
            results.add(new NewsHeadline(
                    1,
                    "US MARKET",
                    "US market sentiment update temporarily unavailable",
                    "Unable to reach live US market feed right now. Click refresh to retry.",
                    "Live US market sentiment feed could not be fetched at this moment. Please try refreshing in a few seconds.",
                    "NEUTRAL",
                    "Market Feed",
                    "https://finance.yahoo.com/markets/",
                    Instant.now().toString()
            ));
        }

        // #2 - #5: Top 4 freshest & most important Indian Stock Market headlines
        List<NewsHeadline> indiaItems = fetchRankedRss(INDIA_STOCKS_RSS_1D, "INDIA MARKET", 2, 4);
        if (indiaItems.size() < 4) {
            List<NewsHeadline> fallback = fetchRankedRss(INDIA_STOCKS_RSS_3D, "INDIA MARKET", 2, 8);
            Set<String> seen = new HashSet<>();
            for (NewsHeadline h : indiaItems) seen.add(normalizeKey(h.title()));
            for (NewsHeadline h : fallback) {
                if (indiaItems.size() >= 4) break;
                if (seen.add(normalizeKey(h.title()))) {
                    indiaItems.add(new NewsHeadline(
                            indiaItems.size() + 2, h.sector(), h.title(), h.summary(),
                            h.fullContent(), h.sentiment(), h.source(), h.link(), h.timestamp()
                    ));
                }
            }
        }
        results.addAll(indiaItems);

        if (!results.isEmpty()) {
            cachedHeadlines = List.copyOf(results);
            cacheUpdatedAtMs = now;
            log.info("Refreshed top {} important live market headlines (force={})", results.size(), forceRefresh);
        }
        return results;
    }

    private List<NewsHeadline> fetchRankedRss(String url, String defaultSector, int startRank, int maxItems) {
        List<ScoredCandidate> candidates = new ArrayList<>();
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(8))
                    .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() != 200 || response.body() == null || response.body().isBlank()) {
                log.warn("RSS fetch failed for {} with status {}", defaultSector, response.statusCode());
                return List.of();
            }

            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setExpandEntityReferences(false);

            Document doc = factory.newDocumentBuilder()
                    .parse(new ByteArrayInputStream(response.body().getBytes(StandardCharsets.UTF_8)));

            NodeList nodes = doc.getElementsByTagName("item");
            Instant now = Instant.now();
            int limitScan = Math.min(nodes.getLength(), 30);

            for (int i = 0; i < limitScan; i++) {
                Element el = (Element) nodes.item(i);
                String rawTitle = getTagText(el, "title");
                String rawDesc = getTagText(el, "description");
                String link = getTagText(el, "link");
                String pubDate = getTagText(el, "pubDate");
                String source = getTagText(el, "source");

                if (rawTitle.isBlank()) continue;

                String title = rawTitle;
                if (source.isBlank() && rawTitle.contains(" - ")) {
                    int lastDash = rawTitle.lastIndexOf(" - ");
                    source = rawTitle.substring(lastDash + 3).trim();
                    title = rawTitle.substring(0, lastDash).trim();
                } else if (!source.isBlank() && rawTitle.endsWith(" - " + source)) {
                    title = rawTitle.substring(0, rawTitle.length() - source.length() - 3).trim();
                }

                String cleanDesc = cleanHtml(rawDesc);
                if (cleanDesc.isBlank() || cleanDesc.equalsIgnoreCase(rawTitle) || cleanDesc.equalsIgnoreCase(title)) {
                    cleanDesc = "Latest market update from " + (source.isBlank() ? "financial news desk" : source)
                            + ". Click this headline to view full details and open the complete article.";
                }
                String summary = cleanDesc.length() > 140 ? cleanDesc.substring(0, 137).trim() + "..." : cleanDesc;
                String sector = defaultSector.equals("US MARKET") ? "US MARKET" : detectIndiaSector(title);
                String sentiment = detectSentiment(title + " " + cleanDesc);
                Instant publishedAt = parsePubDate(pubDate, now);

                double score = scoreImportance(title, source, publishedAt, now);
                NewsHeadline headline = new NewsHeadline(
                        0,
                        sector,
                        title,
                        summary,
                        cleanDesc,
                        sentiment,
                        source.isBlank() ? "News" : source,
                        link,
                        pubDate.isBlank() ? now.toString() : pubDate
                );
                candidates.add(new ScoredCandidate(headline, score, publishedAt));
            }
        } catch (Exception ex) {
            log.warn("Failed to fetch live RSS news for {}: {}", defaultSector, ex.getMessage());
        }

        candidates.sort((a, b) -> {
            int cmp = Double.compare(b.score(), a.score());
            return cmp != 0 ? cmp : b.publishedAt().compareTo(a.publishedAt());
        });

        List<NewsHeadline> selected = new ArrayList<>();
        Set<String> seenKeys = new HashSet<>();
        int rank = startRank;
        for (ScoredCandidate sc : candidates) {
            if (selected.size() >= maxItems) break;
            String key = normalizeKey(sc.headline().title());
            if (!seenKeys.add(key)) continue;
            NewsHeadline h = sc.headline();
            selected.add(new NewsHeadline(
                    rank++, h.sector(), h.title(), h.summary(),
                    h.fullContent(), h.sentiment(), h.source(), h.link(), h.timestamp()
            ));
        }
        return selected;
    }

    private double scoreImportance(String title, String source, Instant publishedAt, Instant now) {
        String t = title.toLowerCase();
        String s = source.toLowerCase();
        double score = 0.0;

        for (String kw : HIGH_IMPACT_KEYWORDS) {
            if (t.contains(kw)) score += 3.0;
        }
        for (String src : TRUSTED_SOURCES) {
            if (s.contains(src)) {
                score += 4.0;
                break;
            }
        }
        // Recency boost: fresher headlines strongly prioritized
        long hoursOld = Math.max(0, Duration.between(publishedAt, now).toHours());
        if (hoursOld <= 3) score += 8.0;
        else if (hoursOld <= 8) score += 6.0;
        else if (hoursOld <= 16) score += 4.0;
        else if (hoursOld <= 24) score += 2.0;
        else if (hoursOld > 48) score -= 4.0;

        return score;
    }

    private Instant parsePubDate(String pubDate, Instant fallback) {
        if (pubDate == null || pubDate.isBlank()) return fallback;
        try {
            return ZonedDateTime.parse(pubDate.trim(), DateTimeFormatter.RFC_1123_DATE_TIME).toInstant();
        } catch (Exception e) {
            return fallback;
        }
    }

    private String normalizeKey(String title) {
        String cleaned = title.toLowerCase().replaceAll("[^a-z0-9 ]", " ").replaceAll("\\s+", " ").trim();
        String[] words = cleaned.split(" ");
        int take = Math.min(words.length, 6);
        return String.join(" ", Arrays.copyOfRange(words, 0, take));
    }

    private String getTagText(Element parent, String tag) {
        NodeList list = parent.getElementsByTagName(tag);
        if (list.getLength() == 0 || list.item(0) == null) return "";
        return list.item(0).getTextContent() == null ? "" : list.item(0).getTextContent().trim();
    }

    private String cleanHtml(String html) {
        if (html == null || html.isBlank()) return "";
        return html
                .replaceAll("<[^>]+>", " ")
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private String detectIndiaSector(String title) {
        String t = title.toLowerCase();
        if (t.contains("nifty") || t.contains("sensex") || t.contains("dalal street")) return "NIFTY / SENSEX";
        if (t.contains("bank") || t.contains("rbi") || t.contains("hdfc") || t.contains("icici") || t.contains("sbi")) return "BANKING";
        if (t.contains("it ") || t.contains("tcs") || t.contains("infosys") || t.contains("wipro") || t.contains("tech")) return "IT & TECH";
        if (t.contains("auto") || t.contains("tata motors") || t.contains("maruti") || t.contains("ev")) return "AUTO & EV";
        if (t.contains("pharma") || t.contains("health") || t.contains("cipla") || t.contains("sun pharma")) return "PHARMA";
        if (t.contains("power") || t.contains("energy") || t.contains("oil") || t.contains("reliance") || t.contains("ntpc")) return "ENERGY / INFRA";
        if (t.contains("sebi") || t.contains("ipo") || t.contains("fii") || t.contains("dii") || t.contains("fpi")) return "MARKET VERDICT";
        return "INDIA STOCKS";
    }

    private String detectSentiment(String text) {
        String t = text.toLowerCase();
        int score = 0;
        String[] bullish = {"rally", "surge", "jump", "gain", "soar", "bull", "buy", "upgrade", "record high", "outperform", "rise", "up ", "boost", "profit", "strong"};
        String[] bearish = {"fall", "drop", "slump", "crash", "bear", "sell", "downgrade", "loss", "weak", "decline", "tumble", "plunge", "risk", "fear", "concern"};
        for (String w : bullish) if (t.contains(w)) score++;
        for (String w : bearish) if (t.contains(w)) score--;
        if (score >= 2) return "BULLISH";
        if (score == 1) return "POSITIVE";
        if (score <= -2) return "BEARISH";
        if (score == -1) return "NEGATIVE";
        return "NEUTRAL";
    }
}
