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
import java.util.ArrayList;
import java.util.List;

@Service
@Slf4j
public class LiveMarketNewsService {

    private static final String US_SENTIMENT_RSS =
            "https://news.google.com/rss/search?q=US+stock+market+Wall+Street+S%26P+500+Nasdaq+sentiment&hl=en-US&gl=US&ceid=US:en";
    private static final String INDIA_STOCKS_RSS =
            "https://news.google.com/rss/search?q=Indian+stock+market+Nifty+Sensex+stocks+verdict+OR+earnings&hl=en-IN&gl=IN&ceid=IN:en";

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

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

    public List<NewsHeadline> fetchTop5LiveNews() {
        List<NewsHeadline> results = new ArrayList<>();

        // #1: US Market Sentiment
        List<NewsHeadline> usItems = fetchRss(US_SENTIMENT_RSS, "US MARKET", 1, 1);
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

        // #2 - #5: Live Indian Stock Market News
        List<NewsHeadline> indiaItems = fetchRss(INDIA_STOCKS_RSS, "INDIA MARKET", 2, 4);
        results.addAll(indiaItems);

        return results;
    }

    private List<NewsHeadline> fetchRss(String url, String defaultSector, int startRank, int maxItems) {
        List<NewsHeadline> items = new ArrayList<>();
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
                return items;
            }

            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setExpandEntityReferences(false);

            Document doc = factory.newDocumentBuilder()
                    .parse(new ByteArrayInputStream(response.body().getBytes(StandardCharsets.UTF_8)));

            NodeList nodes = doc.getElementsByTagName("item");
            int rank = startRank;
            for (int i = 0; i < nodes.getLength() && items.size() < maxItems; i++) {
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

                items.add(new NewsHeadline(
                        rank++,
                        sector,
                        title,
                        summary,
                        cleanDesc,
                        sentiment,
                        source.isBlank() ? "News" : source,
                        link,
                        pubDate.isBlank() ? Instant.now().toString() : pubDate
                ));
            }
        } catch (Exception ex) {
            log.warn("Failed to fetch live RSS news for {}: {}", defaultSector, ex.getMessage());
        }
        return items;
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
        if (t.contains("sebi") || t.contains("ipo") || t.contains("fii") || t.contains("dii")) return "MARKET VERDICT";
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

