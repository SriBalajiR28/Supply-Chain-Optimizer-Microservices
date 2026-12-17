package com.supplychain.inventory.model;

/**
 * Represents the real-time stock health classification for a warehouse inventory item.
 * Recalculated automatically whenever quantityAvailable or reorderPoint changes.
 */
public enum StockStatus {
    IN_STOCK,      // quantityAvailable > reorderPoint
    LOW_STOCK,     // 0 < quantityAvailable <= reorderPoint
    OUT_OF_STOCK   // quantityAvailable <= 0
}
