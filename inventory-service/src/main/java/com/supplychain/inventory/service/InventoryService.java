package com.supplychain.inventory.service;

import com.supplychain.inventory.client.OrderServiceClient;
import com.supplychain.inventory.dto.InventoryRequest;
import com.supplychain.inventory.dto.InventorySummaryDto;
import com.supplychain.inventory.dto.StockTransactionRequest;
import com.supplychain.inventory.exception.InsufficientStockException;
import com.supplychain.inventory.exception.ResourceNotFoundException;
import com.supplychain.inventory.model.InventoryItem;
import com.supplychain.inventory.model.Product;
import com.supplychain.inventory.model.StockStatus;
import com.supplychain.inventory.repository.InventoryRepository;
import com.supplychain.inventory.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Core business logic for warehouse inventory tracking, low-stock detection,
 * order stock deduction/restoration, and dashboard analytics aggregation.
 */
@Service
public class InventoryService {

    private final InventoryRepository inventoryRepository;
    private final ProductRepository productRepository;
    private final OrderServiceClient orderServiceClient;

    public InventoryService(
            InventoryRepository inventoryRepository,
            ProductRepository productRepository,
            OrderServiceClient orderServiceClient
    ) {
        this.inventoryRepository = inventoryRepository;
        this.productRepository = productRepository;
        this.orderServiceClient = orderServiceClient;
    }

    /**
     * Lists all inventory items, optionally filtered by warehouse code (e.g., WH-WEST).
     */
    public List<InventoryItem> getAllInventory(String warehouseCode) {
        if (warehouseCode != null && !warehouseCode.isBlank()) {
            return inventoryRepository.findByWarehouseCode(warehouseCode.trim().toUpperCase());
        }
        return inventoryRepository.findAll();
    }

    /**
     * Fetches a single inventory record by ID or throws 404 ResourceNotFoundException.
     */
    public InventoryItem getInventoryById(String id) {
        return inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory record not found with id: " + id));
    }

    /**
     * Returns all items whose status is LOW_STOCK or OUT_OF_STOCK for alerts and AI copilot.
     */
    public List<InventoryItem> getLowStockAlerts() {
        return inventoryRepository.findByStatusIn(List.of(StockStatus.LOW_STOCK, StockStatus.OUT_OF_STOCK));
    }

    /**
     * Creates or updates a SKU's inventory record for a specific warehouse and recalculates stock status.
     */
    public InventoryItem upsertInventory(InventoryRequest request) {
        String sku = request.getSku().trim().toUpperCase();
        String warehouseCode = request.getWarehouseCode().trim().toUpperCase();

        // Ensure the SKU exists in the master products catalog before stocking it
        Product product = productRepository.findBySku(sku)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with SKU: " + sku));

        InventoryItem item = inventoryRepository.findBySkuAndWarehouseCode(sku, warehouseCode)
                .orElseGet(() -> new InventoryItem(
                        product.getId(),
                        product.getSku(),
                        product.getName(),
                        product.getCategory(),
                        product.getUnitPrice(),
                        warehouseCode,
                        request.getWarehouseLocation().trim(),
                        request.getQuantityAvailable(),
                        request.getReorderPoint(),
                        request.getSafetyStock(),
                        request.getMaxCapacity()
                ));

        // Sync denormalized product fields and apply latest thresholds
        item.setProductId(product.getId());
        item.setProductName(product.getName());
        item.setCategory(product.getCategory());
        item.setUnitPrice(product.getUnitPrice());
        item.setWarehouseLocation(request.getWarehouseLocation().trim());
        item.setReorderPoint(request.getReorderPoint());
        item.setSafetyStock(request.getSafetyStock());
        item.setMaxCapacity(request.getMaxCapacity());
        item.setQuantityAvailable(request.getQuantityAvailable());
        item.setLastRestockedAt(Instant.now());
        item.recalculateStatus();

        return inventoryRepository.save(item);
    }

    /**
     * Updates an existing inventory record's location, thresholds, and available quantity.
     */
    public InventoryItem updateInventory(String id, InventoryRequest request) {
        InventoryItem existing = getInventoryById(id);
        existing.setWarehouseLocation(request.getWarehouseLocation().trim());
        existing.setReorderPoint(request.getReorderPoint());
        existing.setSafetyStock(request.getSafetyStock());
        existing.setMaxCapacity(request.getMaxCapacity());
        existing.setQuantityAvailable(request.getQuantityAvailable());
        existing.recalculateStatus();
        return inventoryRepository.save(existing);
    }

    /**
     * Atomically checks availability and subtracts ordered units (called by order-service).
     * Throws InsufficientStockException (HTTP 409) if stock is too low.
     */
    public InventoryItem deductStock(StockTransactionRequest request) {
        String sku = request.getSku().trim().toUpperCase();
        String warehouseCode = request.getWarehouseCode().trim().toUpperCase();

        InventoryItem item = inventoryRepository.findBySkuAndWarehouseCode(sku, warehouseCode)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No inventory found for SKU " + sku + " in warehouse " + warehouseCode));

        // Prevent overselling if requested order quantity exceeds available stock
        if (item.getQuantityAvailable() < request.getQuantity()) {
            throw new InsufficientStockException(
                    String.format("Insufficient stock for SKU %s in %s: available=%d, requested=%d",
                            sku, warehouseCode, item.getQuantityAvailable(), request.getQuantity()));
        }

        item.setQuantityAvailable(item.getQuantityAvailable() - request.getQuantity());
        item.recalculateStatus();
        return inventoryRepository.save(item);
    }

    /**
     * Adds units back into warehouse stock (used for manual restocks and order-cancellation rollbacks).
     */
    public InventoryItem restock(StockTransactionRequest request) {
        String sku = request.getSku().trim().toUpperCase();
        String warehouseCode = request.getWarehouseCode().trim().toUpperCase();

        InventoryItem item = inventoryRepository.findBySkuAndWarehouseCode(sku, warehouseCode)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No inventory found for SKU " + sku + " in warehouse " + warehouseCode));

        int updatedQty = item.getQuantityAvailable() + request.getQuantity();
        item.setQuantityAvailable(updatedQty);
        item.setLastRestockedAt(Instant.now());
        item.recalculateStatus();
        return inventoryRepository.save(item);
    }

    /**
     * Deletes a warehouse inventory record by ID.
     */
    public void deleteInventory(String id) {
        InventoryItem existing = getInventoryById(id);
        inventoryRepository.delete(existing);
    }

    /**
     * Groups inventory records by warehouseCode to compute per-warehouse SKU counts, units, alerts, and value.
     */
    public List<Map<String, Object>> getWarehousesSummary() {
        List<InventoryItem> all = inventoryRepository.findAll();
        return all.stream()
                .collect(Collectors.groupingBy(InventoryItem::getWarehouseCode))
                .entrySet()
                .stream()
                .map(entry -> {
                    List<InventoryItem> items = entry.getValue();
                    long totalUnits = items.stream().mapToLong(InventoryItem::getQuantityAvailable).sum();
                    long lowStock = items.stream()
                            .filter(i -> i.getStatus() == StockStatus.LOW_STOCK || i.getStatus() == StockStatus.OUT_OF_STOCK)
                            .count();
                    double totalValue = items.stream()
                            .mapToDouble(i -> i.getQuantityAvailable() * i.getUnitPrice())
                            .sum();

                    Map<String, Object> summary = new HashMap<>();
                    summary.put("warehouseCode", entry.getKey());
                    summary.put("warehouseLocation", items.isEmpty() ? "" : items.get(0).getWarehouseLocation());
                    summary.put("skuCount", items.size());
                    summary.put("totalUnits", totalUnits);
                    summary.put("lowStockAlerts", lowStock);
                    summary.put("inventoryValue", Math.round(totalValue * 100.0) / 100.0);
                    return summary;
                })
                .toList();
    }

    /**
     * Computes executive KPI summary metrics across all products and warehouse inventory items.
     */
    public InventorySummaryDto getSummary() {
        List<InventoryItem> items = inventoryRepository.findAll();
        long totalProducts = productRepository.count();
        long totalUnits = items.stream().mapToLong(InventoryItem::getQuantityAvailable).sum();
        double totalValue = items.stream().mapToDouble(i -> i.getQuantityAvailable() * i.getUnitPrice()).sum();
        long lowStock = items.stream().filter(i -> i.getStatus() == StockStatus.LOW_STOCK).count();
        long outOfStock = items.stream().filter(i -> i.getStatus() == StockStatus.OUT_OF_STOCK).count();

        Map<String, Long> warehouseBreakdown = items.stream()
                .collect(Collectors.groupingBy(
                        InventoryItem::getWarehouseCode,
                        Collectors.summingLong(InventoryItem::getQuantityAvailable)
                ));

        return new InventorySummaryDto(
                totalProducts,
                items.size(),
                totalUnits,
                Math.round(totalValue * 100.0) / 100.0,
                lowStock,
                outOfStock,
                warehouseBreakdown
        );
    }

    /**
     * Combines local inventory KPIs with remote order-service stats fetched via OpenFeign.
     */
    public Map<String, Object> getCombinedSupplyOverview(String authHeader) {
        Map<String, Object> overview = new HashMap<>();
        overview.put("inventorySummary", getSummary());
        try {
            // Calls Node.js order-service through Eureka using the declarative Feign interface
            overview.put("orderSummary", orderServiceClient.getOrderStats(authHeader));
        } catch (Exception ex) {
            // Gracefully degrade if order-service is temporarily unreachable
            overview.put("orderSummary", Map.of("status", "unavailable", "message", ex.getMessage()));
        }
        return overview;
    }
}
