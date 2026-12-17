package com.nifty.screener.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.ToString;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * News sentiment data for a stock.
 */
@Entity
@Table(name = "news_sentiment")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NewsSentiment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ns_id")
    private Long nsId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "symbol", nullable = false, updatable = false)
    private Stock stock;

    @Column(name = "sentiment_score", precision = 10, scale = 4)
    private BigDecimal sentimentScore;

    @Column(name = "news_title")
    private String newsTitle;

    @Column(name = "news_source")
    private String newsSource;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "sentiment_category")
    private String sentimentCategory;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;

    @PrePersist
    protected void onCreate() {
        calculatedAt = LocalDateTime.now();
    }
}
