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
 * Volume and liquidity metrics for a stock.
 */
@Entity
@Table(name = "volume_liquidity")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VolumeLiquidity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "vl_id")
    private Long vlId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "symbol", nullable = false, updatable = false)
    private Stock stock;

    @Column(name = "date", nullable = false)
    private LocalDateTime date;

    @Column(name = "turnover_inr_crores", precision = 20, scale = 2)
    private BigDecimal turnoverInrCrores;

    @Column(name = "rvol")
    private BigDecimal rvol;

    @Column(name = "liquidity_tier")
    private String liquidityTier; // VERY_HIGH, HIGH, MODERATE, LOW, VERY_LOW

    @Column(name = "volume_percentile_20")
    private BigDecimal volumePercentile20;

    @Column(name = "volume_percentile_50")
    private BigDecimal volumePercentile50;

    @Column(name = "turnover_percentile_20")
    private BigDecimal turnoverPercentile20;

    @Column(name = "turnover_percentile_50")
    private BigDecimal turnoverPercentile50;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;

    @PrePersist
    protected void onCreate() {
        calculatedAt = LocalDateTime.now();
    }
}