package com.supplychain.inventory.repository;

import com.supplychain.inventory.model.InventoryItem;
import com.supplychain.inventory.model.StockStatus;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data MongoDB repository for the "inventory" warehouse stock collection.
 */
public interface InventoryRepository extends MongoRepository<InventoryItem, String> {
    // Finds the unique inventory record for a specific SKU inside a specific warehouse
    Optional<InventoryItem> findBySkuAndWarehouseCode(String sku, String warehouseCode);
    // Finds stock by productId and warehouseCode
    Optional<InventoryItem> findByProductIdAndWarehouseCode(String productId, String warehouseCode);
    // Lists all SKUs stocked in a given warehouse
    List<InventoryItem> findByWarehouseCode(String warehouseCode);
    // Lists stock positions for a SKU across all warehouses
    List<InventoryItem> findBySku(String sku);
    // Retrieves items matching alert statuses (e.g., LOW_STOCK, OUT_OF_STOCK)
    List<InventoryItem> findByStatusIn(List<StockStatus> statuses);
}
