package com.supplychain.inventory.service;

import com.supplychain.inventory.dto.ProductRequest;
import com.supplychain.inventory.exception.ResourceNotFoundException;
import com.supplychain.inventory.model.Product;
import com.supplychain.inventory.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Business logic for Product Catalog CRUD operations backed by MongoDB ("products" collection).
 */
@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    /**
     * Returns all products in the master catalog.
     */
    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    /**
     * Retrieves a single product by its MongoDB document ID.
     */
    public Product getProductById(String id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
    }

    /**
     * Looks up a product by normalized uppercase SKU (used by order-service during order creation).
     */
    public Product getProductBySku(String sku) {
        return productRepository.findBySku(sku.toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with SKU: " + sku));
    }

    /**
     * Validates SKU uniqueness and saves a new product to MongoDB.
     */
    public Product createProduct(ProductRequest request) {
        String normalizedSku = request.getSku().trim().toUpperCase();
        if (productRepository.existsBySku(normalizedSku)) {
            throw new IllegalArgumentException("Product SKU already exists: " + normalizedSku);
        }
        Product product = new Product(
                normalizedSku,
                request.getName().trim(),
                request.getCategory().trim(),
                request.getDescription() != null ? request.getDescription().trim() : "",
                request.getUnitPrice(),
                request.getSupplierName().trim(),
                request.getLeadTimeDays()
        );
        return productRepository.save(product);
    }

    /**
     * Updates an existing product's metadata while guarding against duplicate SKUs.
     */
    public Product updateProduct(String id, ProductRequest request) {
        Product existing = getProductById(id);
        String normalizedSku = request.getSku().trim().toUpperCase();
        if (!existing.getSku().equals(normalizedSku) && productRepository.existsBySku(normalizedSku)) {
            throw new IllegalArgumentException("Another product already uses SKU: " + normalizedSku);
        }
        existing.setSku(normalizedSku);
        existing.setName(request.getName().trim());
        existing.setCategory(request.getCategory().trim());
        existing.setDescription(request.getDescription() != null ? request.getDescription().trim() : "");
        existing.setUnitPrice(request.getUnitPrice());
        existing.setSupplierName(request.getSupplierName().trim());
        existing.setLeadTimeDays(request.getLeadTimeDays());
        return productRepository.save(existing);
    }

    /**
     * Deletes a product document from the catalog.
     */
    public void deleteProduct(String id) {
        Product existing = getProductById(id);
        productRepository.delete(existing);
    }
}
