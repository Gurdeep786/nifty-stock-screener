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
import java.util.Set;

/**
 * Stock entity representing a NIFTY 500 company.
 */
@Entity
@Table(name = "stocks")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
public class Stock {

    @Id
    @EqualsAndHashCode.Include
    @Column(name = "symbol", nullable = false, length = 20)
    private String symbol;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "exchange", nullable = false, length = 20)
    private String exchange;

    @Column(name = "sector", length = 100)
    private String sector;

    @Column(name = "industry", length = 100)
    private String industry;

    @Column(name = "market_cap", precision = 20, scale = 2)
    private BigDecimal marketCap;

    @Column(name = "price", precision = 15, scale = 2)
    private BigDecimal price;

    @Column(name = "last_updated")
    private LocalDateTime lastUpdated;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "stock", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Set<Indicator> indicators;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "stock", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Set<VolumeLiquidity> volumeLiquidity;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "stock", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Set<FundamentalData> fundamentalData;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "stock", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Set<OwnershipData> ownershipData;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "stock", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Set<NewsSentiment> newsSentiment;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "stock", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Set<BreakoutStatus> breakoutStatus;

    @PrePersist
    protected void onCreate() {
        lastUpdated = LocalDateTime.now();
    }
}
