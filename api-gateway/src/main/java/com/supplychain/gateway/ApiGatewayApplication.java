package com.supplychain.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;

/**
 * Entry point for the Spring Cloud API Gateway (Port 8082).
 * Acts as the single front door for the React frontend, handling routing,
 * CORS, and stateless JWT verification before forwarding traffic downstream.
 */
@SpringBootApplication // Enables Spring Boot auto-configuration (reactive WebFlux + Netty)
@EnableDiscoveryClient // Registers api-gateway with Eureka and enables lb:// service lookups
public class ApiGatewayApplication {

    /**
     * Launches the reactive Spring Cloud Gateway Netty server.
     *
     * @param args optional command-line arguments
     */
    public static void main(String[] args) {
        // Boots the gateway application on port 8082
        SpringApplication.run(ApiGatewayApplication.class, args);
    }
}
