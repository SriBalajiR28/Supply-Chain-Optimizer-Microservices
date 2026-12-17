package com.supplychain.gateway.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Centralized Cross-Origin Resource Sharing (CORS) configuration for the API Gateway.
 * Allows the React Vite frontend (http://localhost:5173) to send API requests
 * and Authorization headers through port 8082.
 */
@Configuration
public class GatewayCorsConfig {

    /**
     * Builds a reactive CorsWebFilter applied to every incoming gateway route.
     *
     * @return configured CorsWebFilter bean
     */
    @Bean
    public CorsWebFilter corsWebFilter() {
        CorsConfiguration corsConfig = new CorsConfiguration();
        // Allow requests only from the local React development origins
        corsConfig.setAllowedOrigins(List.of("http://localhost:5173", "http://127.0.0.1:5173"));
        // Permit standard REST verbs plus preflight OPTIONS requests
        corsConfig.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        // Permit JWT Authorization header and standard JSON/CORS headers
        corsConfig.setAllowedHeaders(Arrays.asList("Authorization", "Content-Type", "X-Requested-With", "Accept", "Origin"));
        // Expose custom user identity headers to browser clients if needed
        corsConfig.setExposedHeaders(Arrays.asList("Authorization", "X-User-Id", "X-User-Role"));
        // Allow credentials/Authorization headers across origins
        corsConfig.setAllowCredentials(true);
        // Cache browser preflight OPTIONS responses for 1 hour (3600 seconds)
        corsConfig.setMaxAge(3600L);

        // Apply these CORS rules to every path ("/**") handled by the gateway
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", corsConfig);
        return new CorsWebFilter(source);
    }
}
