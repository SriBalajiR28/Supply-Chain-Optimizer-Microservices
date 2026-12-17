package com.supplychain.inventory.dto;

import java.util.Map;

public class InventorySummaryDto {
    private long totalProducts;
    private long totalInventoryRecords;
    private long totalUnitsInStock;
    private double totalInventoryValue;
    private long lowStockCount;
    private long outOfStockCount;
    private Map<String, Long> warehouseUnitBreakdown;

    public InventorySummaryDto() {
    }

    public InventorySummaryDto(
            long totalProducts,
            long totalInventoryRecords,
            long totalUnitsInStock,
            double totalInventoryValue,
            long lowStockCount,
            long outOfStockCount,
            Map<String, Long> warehouseUnitBreakdown
    ) {
        this.totalProducts = totalProducts;
        this.totalInventoryRecords = totalInventoryRecords;
        this.totalUnitsInStock = totalUnitsInStock;
        this.totalInventoryValue = totalInventoryValue;
        this.lowStockCount = lowStockCount;
        this.outOfStockCount = outOfStockCount;
        this.warehouseUnitBreakdown = warehouseUnitBreakdown;
    }

    public long getTotalProducts() {
        return totalProducts;
    }

    public void setTotalProducts(long totalProducts) {
        this.totalProducts = totalProducts;
    }

    public long getTotalInventoryRecords() {
        return totalInventoryRecords;
    }

    public void setTotalInventoryRecords(long totalInventoryRecords) {
        this.totalInventoryRecords = totalInventoryRecords;
    }

    public long getTotalUnitsInStock() {
        return totalUnitsInStock;
    }

    public void setTotalUnitsInStock(long totalUnitsInStock) {
        this.totalUnitsInStock = totalUnitsInStock;
    }

    public double getTotalInventoryValue() {
        return totalInventoryValue;
    }

    public void setTotalInventoryValue(double totalInventoryValue) {
        this.totalInventoryValue = totalInventoryValue;
    }

    public long getLowStockCount() {
        return lowStockCount;
    }

    public void setLowStockCount(long lowStockCount) {
        this.lowStockCount = lowStockCount;
    }

    public long getOutOfStockCount() {
        return outOfStockCount;
    }

    public void setOutOfStockCount(long outOfStockCount) {
        this.outOfStockCount = outOfStockCount;
    }

    public Map<String, Long> getWarehouseUnitBreakdown() {
        return warehouseUnitBreakdown;
    }

    public void setWarehouseUnitBreakdown(Map<String, Long> warehouseUnitBreakdown) {
        this.warehouseUnitBreakdown = warehouseUnitBreakdown;
    }
}
