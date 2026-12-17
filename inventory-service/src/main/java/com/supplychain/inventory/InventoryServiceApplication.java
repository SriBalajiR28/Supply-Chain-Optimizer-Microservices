package com.supplychain.inventory;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/**
 * Entry point for the Product & Warehouse Inventory Microservice (Port 8083).
 * Manages the "products" and "inventory" MongoDB collections, monitors low-stock
 * thresholds, and communicates with order-service via OpenFeign.
 */
@SpringBootApplication  // Enables Spring Boot auto-configuration and component scanning
@EnableDiscoveryClient  // Registers inventory-service with Netflix Eureka (8761)
@EnableFeignClients     // Activates declarative REST clients (@FeignClient)
@EnableMongoAuditing    // Automatically populates @CreatedDate and @LastModifiedDate timestamps
public class InventoryServiceApplication {

    /**
     * Launches the inventory-service Spring Boot application on port 8083.
     */
    public static void main(String[] args) {
        SpringApplication.run(InventoryServiceApplication.class, args);
    }
}
