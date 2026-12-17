package com.supplychain.inventory.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "inventory")
@CompoundIndex(name = "sku_warehouse_idx", def = "{'sku': 1, 'warehouseCode': 1}", unique = true)
public class InventoryItem {

    @Id
    private String id;

    private String productId;
    private String sku;
    private String productName;
    private String category;
    private double unitPrice;

    private String warehouseCode;
    private String warehouseLocation;

    private int quantityAvailable;
    private int reservedQuantity;
    private int reorderPoint;
    private int safetyStock;
    private int maxCapacity;

    private StockStatus status;
    private Instant lastRestockedAt;

    @LastModifiedDate
    private Instant updatedAt;

    public InventoryItem() {
    }

    public InventoryItem(
            String productId,
            String sku,
            String productName,
            String category,
            double unitPrice,
            String warehouseCode,
            String warehouseLocation,
            int quantityAvailable,
            int reorderPoint,
            int safetyStock,
            int maxCapacity
    ) {
        this.productId = productId;
        this.sku = sku;
        this.productName = productName;
        this.category = category;
        this.unitPrice = unitPrice;
        this.warehouseCode = warehouseCode;
        this.warehouseLocation = warehouseLocation;
        this.quantityAvailable = quantityAvailable;
        this.reservedQuantity = 0;
        this.reorderPoint = reorderPoint;
        this.safetyStock = safetyStock;
        this.maxCapacity = maxCapacity;
        this.lastRestockedAt = Instant.now();
        recalculateStatus();
    }

    /**
     * Evaluates available stock against the reorder threshold and updates the status badge.
     */
    public void recalculateStatus() {
        if (this.quantityAvailable <= 0) {
            this.status = StockStatus.OUT_OF_STOCK;
        } else if (this.quantityAvailable <= this.reorderPoint) {
            this.status = StockStatus.LOW_STOCK;
        } else {
            this.status = StockStatus.IN_STOCK;
        }
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getProductId() {
        return productId;
    }

    public void setProductId(String productId) {
        this.productId = productId;
    }

    public String getSku() {
        return sku;
    }

    public void setSku(String sku) {
        this.sku = sku;
    }

    public String getProductName() {
        return productName;
    }

    public void setProductName(String productName) {
        this.productName = productName;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public double getUnitPrice() {
        return unitPrice;
    }

    public void setUnitPrice(double unitPrice) {
        this.unitPrice = unitPrice;
    }

    public String getWarehouseCode() {
        return warehouseCode;
    }

    public void setWarehouseCode(String warehouseCode) {
        this.warehouseCode = warehouseCode;
    }

    public String getWarehouseLocation() {
        return warehouseLocation;
    }

    public void setWarehouseLocation(String warehouseLocation) {
        this.warehouseLocation = warehouseLocation;
    }

    public int getQuantityAvailable() {
        return quantityAvailable;
    }

    public void setQuantityAvailable(int quantityAvailable) {
        this.quantityAvailable = quantityAvailable;
        recalculateStatus();
    }

    public int getReservedQuantity() {
        return reservedQuantity;
    }

    public void setReservedQuantity(int reservedQuantity) {
        this.reservedQuantity = reservedQuantity;
    }

    public int getReorderPoint() {
        return reorderPoint;
    }

    public void setReorderPoint(int reorderPoint) {
        this.reorderPoint = reorderPoint;
        recalculateStatus();
    }

    public int getSafetyStock() {
        return safetyStock;
    }

    public void setSafetyStock(int safetyStock) {
        this.safetyStock = safetyStock;
    }

    public int getMaxCapacity() {
        return maxCapacity;
    }

    public void setMaxCapacity(int maxCapacity) {
        this.maxCapacity = maxCapacity;
    }

    public StockStatus getStatus() {
        return status;
    }

    public void setStatus(StockStatus status) {
        this.status = status;
    }

    public Instant getLastRestockedAt() {
        return lastRestockedAt;
    }

    public void setLastRestockedAt(Instant lastRestockedAt) {
        this.lastRestockedAt = lastRestockedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
