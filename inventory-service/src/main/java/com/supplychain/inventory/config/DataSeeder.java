package com.supplychain.inventory.config;

import com.supplychain.inventory.model.InventoryItem;
import com.supplychain.inventory.model.Product;
import com.supplychain.inventory.repository.InventoryRepository;
import com.supplychain.inventory.repository.ProductRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Startup runner that seeds 6 industrial products and 6 warehouse inventory records
 * (including intentional LOW_STOCK items so alerts and AI forecasting work immediately).
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private final ProductRepository productRepository;
    private final InventoryRepository inventoryRepository;

    public DataSeeder(ProductRepository productRepository, InventoryRepository inventoryRepository) {
        this.productRepository = productRepository;
        this.inventoryRepository = inventoryRepository;
    }

    /**
     * Runs once after startup to populate "products" and "inventory" if empty.
     */
    @Override
    public void run(String... args) {
        if (productRepository.count() == 0) {
            // Save products first so MongoDB generates their document IDs
            List<Product> products = productRepository.saveAll(List.of(
                    new Product("SKU-1001", "iPhone 16 Pro Max (256GB)", "Smartphones", "Flagship 5G smartphone with A18 Pro chip and titanium frame", 1199.00, "Apple Distribution Inc", 5),
                    new Product("SKU-1002", "Samsung Galaxy S25 Ultra", "Smartphones", "Pro-grade AI smartphone with 200MP camera and S-Pen", 1099.00, "Samsung Electronics", 4),
                    new Product("SKU-1003", "Ergonomic Mesh Office Chair", "Furniture", "Adjustable lumbar support breathable executive chair", 349.00, "ComfortLiving Furnishings", 10),
                    new Product("SKU-1004", "Oak Standing Work Desk (60\")", "Furniture", "Dual-motor height-adjustable solid oak office desk", 520.00, "Nordic Woodcraft Co", 7),
                    new Product("SKU-1005", "MacBook Air M4 (15-inch)", "Laptops", "Ultra-thin M4 laptop with 16GB unified memory and 512GB SSD", 1399.00, "Apple Distribution Inc", 12),
                    new Product("SKU-1006", "Sony 55\" 4K Smart OLED TV", "Electronics", "Bravia OLED 4K HDR smart television with Dolby Atmos", 1290.00, "Sony Home Entertainment", 6)
            ));

            // Link initial warehouse inventory records across WH-WEST, WH-EAST, and WH-CENTRAL
            if (inventoryRepository.count() == 0) {
                inventoryRepository.saveAll(List.of(
                        new InventoryItem(products.get(0).getId(), "SKU-1001", products.get(0).getName(), products.get(0).getCategory(), products.get(0).getUnitPrice(), "WH-WEST", "Los Angeles, CA", 140, 40, 25, 500),
                        new InventoryItem(products.get(1).getId(), "SKU-1002", products.get(1).getName(), products.get(1).getCategory(), products.get(1).getUnitPrice(), "WH-WEST", "Los Angeles, CA", 22, 35, 20, 400),
                        new InventoryItem(products.get(2).getId(), "SKU-1003", products.get(2).getName(), products.get(2).getCategory(), products.get(2).getUnitPrice(), "WH-EAST", "Newark, NJ", 64, 20, 12, 200),
                        new InventoryItem(products.get(3).getId(), "SKU-1004", products.get(3).getName(), products.get(3).getCategory(), products.get(3).getUnitPrice(), "WH-CENTRAL", "Dallas, TX", 18, 30, 15, 600),
                        new InventoryItem(products.get(4).getId(), "SKU-1005", products.get(4).getName(), products.get(4).getCategory(), products.get(4).getUnitPrice(), "WH-EAST", "Newark, NJ", 9, 15, 10, 100),
                        new InventoryItem(products.get(5).getId(), "SKU-1006", products.get(5).getName(), products.get(5).getCategory(), products.get(5).getUnitPrice(), "WH-CENTRAL", "Dallas, TX", 95, 25, 15, 300)
                ));
            }
        }
    }
}
