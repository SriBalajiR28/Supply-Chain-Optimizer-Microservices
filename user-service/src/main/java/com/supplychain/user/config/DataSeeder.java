package com.supplychain.user.config;

import com.supplychain.user.model.Role;
import com.supplychain.user.model.User;
import com.supplychain.user.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Startup runner that seeds 4 default demo accounts (one per RBAC role)
 * into MongoDB if the "users" collection is currently empty.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * Executed automatically once the Spring Boot application context finishes starting.
     */
    @Override
    public void run(String... args) {
        // Only insert seed accounts on first run so existing users are never overwritten
        if (userRepository.count() == 0) {
            userRepository.save(new User(
                    "System Administrator",
                    "admin@supplychain.ai",
                    passwordEncoder.encode("Admin@123"),
                    Role.ADMIN,
                    "Executive Operations"
            ));
            userRepository.save(new User(
                    "Maya Lin",
                    "scm@supplychain.ai",
                    passwordEncoder.encode("Manager@123"),
                    Role.SUPPLY_CHAIN_MANAGER,
                    "Global Supply Chain"
            ));
            userRepository.save(new User(
                    "Alex Rivera",
                    "inventory@supplychain.ai",
                    passwordEncoder.encode("Manager@123"),
                    Role.INVENTORY_MANAGER,
                    "Inventory Control"
            ));
            userRepository.save(new User(
                    "Jordan Patel",
                    "warehouse@supplychain.ai",
                    passwordEncoder.encode("Manager@123"),
                    Role.WAREHOUSE_MANAGER,
                    "West Coast Hub"
            ));
        }
    }
}
