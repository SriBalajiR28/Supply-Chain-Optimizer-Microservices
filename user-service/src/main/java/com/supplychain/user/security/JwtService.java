package com.supplychain.user.security;

import com.supplychain.user.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;

/**
 * Utility service responsible for generating, parsing, and validating HS256 JWT tokens.
 * Uses the same shared secret across Spring Boot and Node.js services for single sign-on.
 */
@Service
public class JwtService {

    // Secret key string loaded from application.yml (min 32+ bytes for HS256)
    @Value("${jwt.secret}")
    private String jwtSecret;

    // Token lifetime in milliseconds (default 24 hours = 86,400,000 ms)
    @Value("${jwt.expiration-ms}")
    private long jwtExpirationMs;

    /**
     * Converts the configured UTF-8 secret string into an HMAC-SHA256 SecretKey.
     *
     * @return cryptographic signing key
     */
    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
    }

    /**
     * Builds and signs a JWT containing the user's ID, role, full name, and email subject.
     *
     * @param user authenticated User entity
     * @return compact signed JWT string
     */
    public String generateToken(User user) {
        // Embed custom claims so downstream services and the UI know the user's role and identity
        Map<String, Object> claims = new HashMap<>();
        claims.put("userId", user.getId());
        claims.put("role", user.getRole().name());
        claims.put("fullName", user.getFullName());

        Date now = new Date();
        Date expiry = new Date(now.getTime() + jwtExpirationMs);

        return Jwts.builder()
                .claims(claims)
                .subject(user.getEmail()) // Standard JWT "sub" claim stores the user's email
                .issuedAt(now)
                .expiration(expiry)
                .signWith(getSigningKey())
                .compact();
    }

    /**
     * Verifies the JWT signature and parses all payload claims.
     *
     * @param token raw JWT string
     * @return parsed Claims object
     */
    public Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    /**
     * Extracts the email ("sub" claim) from a signed JWT.
     *
     * @param token raw JWT string
     * @return user's email address
     */
    public String extractEmail(String token) {
        return extractAllClaims(token).getSubject();
    }

    /**
     * Validates that the token signature is authentic and has not expired.
     *
     * @param token raw JWT string
     * @return true if valid and unexpired, false otherwise
     */
    public boolean isTokenValid(String token) {
        try {
            Claims claims = extractAllClaims(token);
            return claims.getExpiration().after(new Date());
        } catch (Exception ex) {
            return false;
        }
    }

    /**
     * Exposes the configured expiration duration so AuthResponse can inform the client.
     *
     * @return token expiration duration in milliseconds
     */
    public long getJwtExpirationMs() {
        return jwtExpirationMs;
    }
}
