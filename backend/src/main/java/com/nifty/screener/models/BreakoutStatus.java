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
 * Breakout status for a stock.
 */
@Entity
@Table(name = "breakout_status")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BreakoutStatus {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "bs_id")
    private Long bsId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "symbol", nullable = false, updatable = false)
    private Stock stock;

    @Column(name = "is_breakout")
    private Boolean isBreakout;

    @Column(name = "breakout_type")
    private String breakoutType;

    @Column(name = "breakout_price", precision = 15, scale = 2)
    private BigDecimal breakoutPrice;

    @Column(name = "breakout_date")
    private LocalDateTime breakoutDate;

    @Column(name = "conformation_candles")
    private Integer conformationCandles;

    @Column(name = "conformation_timeframe")
    private String conformationTimeframe;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;

    @PrePersist
    protected void onCreate() {
        calculatedAt = LocalDateTime.now();
    }
}
