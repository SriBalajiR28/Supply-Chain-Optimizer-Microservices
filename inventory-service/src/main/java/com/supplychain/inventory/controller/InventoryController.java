package com.supplychain.inventory.controller;

import com.supplychain.inventory.dto.InventoryRequest;
import com.supplychain.inventory.dto.InventorySummaryDto;
import com.supplychain.inventory.dto.StockTransactionRequest;
import com.supplychain.inventory.model.InventoryItem;
import com.supplychain.inventory.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * REST controller for warehouse stock monitoring, low-stock alerts, stock deduction/restocking,
 * and cross-service overview telemetry under /api/inventory.
 */
@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    /** GET /api/inventory — Lists warehouse stock (filterable by ?warehouseCode=...). */
    @GetMapping
    public ResponseEntity<List<InventoryItem>> getAllInventory(
            @RequestParam(value = "warehouseCode", required = false) String warehouseCode
    ) {
        return ResponseEntity.ok(inventoryService.getAllInventory(warehouseCode));
    }

    /** GET /api/inventory/{id} — Retrieves a single inventory item by ID. */
    @GetMapping("/{id}")
    public ResponseEntity<InventoryItem> getInventoryById(@PathVariable String id) {
        return ResponseEntity.ok(inventoryService.getInventoryById(id));
    }

    /** GET /api/inventory/low-stock — Lists items currently at LOW_STOCK or OUT_OF_STOCK. */
    @GetMapping("/low-stock")
    public ResponseEntity<List<InventoryItem>> getLowStockAlerts() {
        return ResponseEntity.ok(inventoryService.getLowStockAlerts());
    }

    /** GET /api/inventory/summary — Returns executive inventory KPI totals. */
    @GetMapping("/summary")
    public ResponseEntity<InventorySummaryDto> getSummary() {
        return ResponseEntity.ok(inventoryService.getSummary());
    }

    /** GET /api/inventory/warehouses — Returns per-warehouse unit and value breakdown. */
    @GetMapping("/warehouses")
    public ResponseEntity<List<Map<String, Object>>> getWarehousesSummary() {
        return ResponseEntity.ok(inventoryService.getWarehousesSummary());
    }

    /** GET /api/inventory/overview — Aggregates inventory KPIs with order-service stats via Feign. */
    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> getCombinedOverview(
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authHeader
    ) {
        return ResponseEntity.ok(inventoryService.getCombinedSupplyOverview(authHeader));
    }

    /** POST /api/inventory — Creates or updates warehouse stock for a SKU. */
    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'INVENTORY_MANAGER', 'WAREHOUSE_MANAGER', 'SUPPLY_CHAIN_MANAGER')")
    public ResponseEntity<InventoryItem> upsertInventory(@Valid @RequestBody InventoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inventoryService.upsertInventory(request));
    }

    /** PUT /api/inventory/{id} — Updates an existing warehouse inventory record. */
    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'INVENTORY_MANAGER', 'WAREHOUSE_MANAGER', 'SUPPLY_CHAIN_MANAGER')")
    public ResponseEntity<InventoryItem> updateInventory(
            @PathVariable String id,
            @Valid @RequestBody InventoryRequest request
    ) {
        return ResponseEntity.ok(inventoryService.updateInventory(id, request));
    }

    /** POST /api/inventory/deduct — Deducts stock during order placement in order-service. */
    @PostMapping("/deduct")
    public ResponseEntity<InventoryItem> deductStock(@Valid @RequestBody StockTransactionRequest request) {
        return ResponseEntity.ok(inventoryService.deductStock(request));
    }

    /** POST /api/inventory/restock — Adds units to warehouse stock or restores cancelled orders. */
    @PostMapping("/restock")
    @PreAuthorize("hasAnyRole('ADMIN', 'INVENTORY_MANAGER', 'WAREHOUSE_MANAGER', 'SUPPLY_CHAIN_MANAGER')")
    public ResponseEntity<InventoryItem> restock(@Valid @RequestBody StockTransactionRequest request) {
        return ResponseEntity.ok(inventoryService.restock(request));
    }

    /** DELETE /api/inventory/{id} — Removes a warehouse stock record (Admin & Inventory Mgr). */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'INVENTORY_MANAGER')")
    public ResponseEntity<Void> deleteInventory(@PathVariable String id) {
        inventoryService.deleteInventory(id);
        return ResponseEntity.noContent().build();
    }
}
