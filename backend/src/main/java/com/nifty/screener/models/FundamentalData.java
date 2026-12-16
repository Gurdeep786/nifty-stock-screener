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
 * Fundamental analysis data for a stock.
 */
@Entity
@Table(name = "fundamental_data")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FundamentalData {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "fd_id")
    private Long fdId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "symbol", nullable = false, updatable = false)
    private Stock stock;

    @Column(name = "pe_ratio")
    private BigDecimal peRatio;

    @Column(name = "pb_ratio")
    private BigDecimal pbRatio;

    @Column(name = "dividend_yield")
    private BigDecimal dividendYield;

    @Column(name = "market_cap_inr_crores", precision = 30, scale = 2)
    private BigDecimal marketCapInrCrores;

    @Column(name = "book_value_per_share")
    private BigDecimal bookValuePerShare;

    @Column(name = "eps")
    private BigDecimal eps;

    @Column(name = "fifty_two_week_high")
    private BigDecimal fiftyTwoWeekHigh;

    @Column(name = "fifty_two_week_low")
    private BigDecimal fiftyTwoWeekLow;

    @Column(name = "face_value")
    private BigDecimal faceValue;

    @Column(name = "face_value_currency")
    private String faceValueCurrency;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;

    @PrePersist
    protected void onCreate() {
        calculatedAt = LocalDateTime.now();
    }
}