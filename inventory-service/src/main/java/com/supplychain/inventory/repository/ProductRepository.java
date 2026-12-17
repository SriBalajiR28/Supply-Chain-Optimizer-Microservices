package com.supplychain.inventory.repository;

import com.supplychain.inventory.model.Product;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data MongoDB repository for the "products" catalog collection.
 */
public interface ProductRepository extends MongoRepository<Product, String> {
    // Finds a product by its unique uppercase Stock Keeping Unit (SKU)
    Optional<Product> findBySku(String sku);
    // Checks whether a SKU already exists before creating a new product
    boolean existsBySku(String sku);
    // Filters products by category name (case-insensitive)
    List<Product> findByCategoryIgnoreCase(String category);
}
