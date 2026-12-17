package com.supplychain.inventory.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.Map;

/**
 * Declarative Spring Cloud OpenFeign client for calling the Node.js order-service
 * via Netflix Eureka discovery ("order-service") without hardcoding host/port URLs.
 */
@FeignClient(name = "order-service")
public interface OrderServiceClient {

    /**
     * Fetches aggregate order count, revenue, and SKU sales statistics from order-service.
     *
     * @param authorizationHeader Bearer JWT forwarded so order-service authorizes the request
     * @return map of order telemetry metrics
     */
    @GetMapping("/api/orders/stats")
    Map<String, Object> getOrderStats(@RequestHeader("Authorization") String authorizationHeader);
}
