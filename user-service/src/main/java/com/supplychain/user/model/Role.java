package com.supplychain.user.model;

/**
 * Defines the four Role-Based Access Control (RBAC) roles in the Supply Chain platform.
 * Each user is assigned one role stored in MongoDB and embedded into their JWT token.
 */
public enum Role {
    ADMIN,                 // Full access: user/role management, delete records, orders, AI approvals
    INVENTORY_MANAGER,     // Full product catalog & warehouse stock CRUD, restock, AI forecasting
    SUPPLY_CHAIN_MANAGER,  // Strategic planning: orders, AI forecasts, and PO recommendation approvals
    WAREHOUSE_MANAGER      // Floor operations: warehouse stock restock and order shipping status updates
}
