package com.supplychain.discovery;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.netflix.eureka.server.EnableEurekaServer;

/**
 * Entry point for the Netflix Eureka Service Discovery Server (Port 8761).
 * All Spring Boot and Node.js microservices register here so they can find
 * each other dynamically by service name instead of hardcoded IP/port URLs.
 */
@SpringBootApplication // Enables Spring Boot auto-configuration and component scanning
@EnableEurekaServer    // Turns this Spring Boot app into a Netflix Eureka registry server
public class DiscoveryServerApplication {

    /**
     * Bootstraps the Eureka Discovery Server embedded Tomcat application.
     *
     * @param args optional command-line startup arguments
     */
    public static void main(String[] args) {
        // Starts the Spring application context and launches the Eureka dashboard on port 8761
        SpringApplication.run(DiscoveryServerApplication.class, args);
    }
}
