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
 * Technical indicators for a stock (EMA, RSI, MACD, etc.).
 */
@Entity
@Table(name = "indicators")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Indicator {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "indicator_id")
    private Long indicatorId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "symbol", nullable = false, updatable = false)
    private Stock stock;

    @Column(name = "date", nullable = false)
    private LocalDateTime date;

    @Column(name = "ema_20", precision = 15, scale = 4)
    private BigDecimal ema20;

    @Column(name = "ema_50", precision = 15, scale = 4)
    private BigDecimal ema50;

    @Column(name = "rsi", precision = 5, scale = 2)
    private BigDecimal rsi;

    @Column(name = "macd", precision = 15, scale = 4)
    private BigDecimal macd;

    @Column(name = "macd_signal", precision = 15, scale = 4)
    private BigDecimal macdSignal;

    @Column(name = "macd_histogram", precision = 15, scale = 4)
    private BigDecimal macdHistogram;

    @Column(name = "bb_upper", precision = 15, scale = 4)
    private BigDecimal bbUpper;

    @Column(name = "bb_lower", precision = 15, scale = 4)
    private BigDecimal bbLower;

    @Column(name = "bb_middle", precision = 15, scale = 4)
    private BigDecimal bbMiddle;

    @Column(name = "at_r", precision = 10, scale = 4)
    private BigDecimal atr;

    @Column(name = "adx", precision = 5, scale = 2)
    private BigDecimal adx;

    @Column(name = "volume_sma_20")
    private BigDecimal volumeSma20;

    @Column(name = "volume_sma_50")
    private BigDecimal volumeSma50;

    @Column(name = "rvol")
    private BigDecimal rvol;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;

    @PrePersist
    protected void onCreate() {
        calculatedAt = LocalDateTime.now();
    }
}