package com.supplychain.user;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/**
 * Entry point for the User & Authentication Microservice (Port 8081).
 * Handles user registration, login, BCrypt password hashing, JWT issuance,
 * and Role-Based Access Control (RBAC) backed by MongoDB.
 */
@SpringBootApplication  // Enables Spring Boot auto-configuration and component scanning
@EnableDiscoveryClient  // Registers user-service with Netflix Eureka (8761)
@EnableMongoAuditing    // Automatically populates @CreatedDate and @LastModifiedDate fields
public class UserServiceApplication {

    /**
     * Launches the user-service Spring Boot application.
     *
     * @param args optional command-line startup arguments
     */
    public static void main(String[] args) {
        // Starts embedded Tomcat on port 8081
        SpringApplication.run(UserServiceApplication.class, args);
    }
}
