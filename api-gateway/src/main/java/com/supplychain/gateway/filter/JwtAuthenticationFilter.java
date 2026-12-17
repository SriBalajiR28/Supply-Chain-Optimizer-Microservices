package com.supplychain.gateway.filter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Global Spring Cloud Gateway filter that validates JWT Bearer tokens on every
 * protected request and forwards user identity headers to downstream services.
 */
@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    // Endpoints that do not require an existing JWT (login, register, health checks)
    private static final List<String> OPEN_API_PREFIXES = List.of(
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/validate",
            "/actuator",
            "/eureka"
    );

    // Shared HMAC secret key injected from application.yml (must match user-service & Node services)
    @Value("${jwt.secret}")
    private String jwtSecret;

    /**
     * Intercepts each request before routing, verifies the JWT signature and expiry,
     * and attaches X-User-Id, X-User-Email, and X-User-Role headers for downstream services.
     *
     * @param exchange current HTTP request/response context
     * @param chain remaining gateway filters
     * @return reactive completion signal
     */
    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // Bypass JWT check for browser CORS preflight OPTIONS calls and public auth routes
        if (request.getMethod() == HttpMethod.OPTIONS || isOpenEndpoint(path)) {
            return chain.filter(exchange);
        }

        // Ensure the request includes an "Authorization: Bearer <token>" header
        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return onError(exchange, "Missing or invalid Authorization header", HttpStatus.UNAUTHORIZED);
        }

        // Strip the "Bearer " prefix (7 characters) to isolate the raw JWT string
        String token = authHeader.substring(7).trim();
        try {
            // Reconstruct the HS256 secret key from UTF-8 bytes and validate signature + expiration
            SecretKey key = Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            // Extract custom identity claims embedded by user-service during login/registration
            String userId = claims.get("userId", String.class);
            String email = claims.getSubject();
            String role = claims.get("role", String.class);

            // Mutate the request to pass verified user metadata downstream via HTTP headers
            ServerHttpRequest mutatedRequest = request.mutate()
                    .header("X-User-Id", userId != null ? userId : "")
                    .header("X-User-Email", email != null ? email : "")
                    .header("X-User-Role", role != null ? role : "")
                    .build();

            return chain.filter(exchange.mutate().request(mutatedRequest).build());
        } catch (Exception ex) {
            // Reject expired, tampered, or malformed tokens with HTTP 401 Unauthorized
            return onError(exchange, "JWT validation failed: " + ex.getMessage(), HttpStatus.UNAUTHORIZED);
        }
    }

    /**
     * Checks whether the requested path starts with any public route prefix.
     *
     * @param path request URI path
     * @return true if authentication is not required
     */
    private boolean isOpenEndpoint(String path) {
        return OPEN_API_PREFIXES.stream().anyMatch(path::startsWith);
    }

    /**
     * Writes a structured JSON error payload directly to the reactive HTTP response.
     *
     * @param exchange current server web exchange
     * @param message human-readable error message
     * @param status HTTP status code to return (e.g., 401)
     * @return reactive write completion signal
     */
    private Mono<Void> onError(ServerWebExchange exchange, String message, HttpStatus status) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        // Escape quotes inside the message to keep the JSON payload valid
        String body = String.format("{\"error\":\"%s\",\"status\":%d}", message.replace("\"", "'"), status.value());
        DataBuffer buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }

    /**
     * Runs early in the gateway filter chain (before routing) so invalid tokens fail fast.
     *
     * @return filter precedence order (-1)
     */
    @Override
    public int getOrder() {
        return -1;
    }
}
