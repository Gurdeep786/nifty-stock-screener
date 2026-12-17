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
 * Ownership pattern data for a stock.
 */
@Entity
@Table(name = "ownership_data")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OwnershipData {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "od_id")
    private Long odId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "symbol", nullable = false, updatable = false)
    private Stock stock;

    @Column(name = "promoter_pct")
    private BigDecimal promoterPct;

    @Column(name = "institutional_pct")
    private BigDecimal institutionalPct;

    @Column(name = "public_pct")
    private BigDecimal publicPct;

    @Column(name = "fpi_pct")
    private BigDecimal fpiPct;

    @Column(name = "domestic_inst_pct")
    private BigDecimal domesticInstPct;

    @Column(name = "shares_outstanding")
    private BigDecimal sharesOutstanding;

    @Column(name = "promoter_shares")
    private BigDecimal promoterShares;

    @Column(name = "institutional_shares")
    private BigDecimal institutionalShares;

    @Column(name = "public_shares")
    private BigDecimal publicShares;

    @Column(name = "holding_pattern_date")
    private LocalDateTime holdingPatternDate;

    @Column(name = "calculated_at")
    private LocalDateTime calculatedAt;

    @PrePersist
    protected void onCreate() {
        calculatedAt = LocalDateTime.now();
    }
}