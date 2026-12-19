package com.nifty.screener.models;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(
    name = "watchlist_items",
    uniqueConstraints = @UniqueConstraint(columnNames = {"category_id", "symbol"})
)
public class WatchlistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "category_id", nullable = false)
    private Long categoryId;

    @Column(nullable = false, length = 32)
    private String symbol;

    @Column(name = "company_name", length = 180)
    private String companyName;

    @Column(length = 120)
    private String sector;

    @Column(name = "added_date", nullable = false)
    private LocalDate addedDate = LocalDate.now();

    @Column(name = "user_id")
    private Long userId;

    public WatchlistItem() {}

    public WatchlistItem(Long categoryId, String symbol, String companyName, String sector) {
        this.categoryId = categoryId;
        this.symbol = symbol;
        this.companyName = companyName;
        this.sector = sector;
        this.addedDate = LocalDate.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getCategoryId() { return categoryId; }
    public void setCategoryId(Long categoryId) { this.categoryId = categoryId; }
    public String getSymbol() { return symbol; }
    public void setSymbol(String symbol) { this.symbol = symbol; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getSector() { return sector; }
    public void setSector(String sector) { this.sector = sector; }
    public LocalDate getAddedDate() { return addedDate; }
    public void setAddedDate(LocalDate addedDate) { this.addedDate = addedDate; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
}

