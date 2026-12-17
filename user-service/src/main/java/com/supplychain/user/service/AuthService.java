package com.supplychain.user.service;

import com.supplychain.user.dto.AuthResponse;
import com.supplychain.user.dto.LoginRequest;
import com.supplychain.user.dto.RegisterRequest;
import com.supplychain.user.dto.UserResponse;
import com.supplychain.user.model.Role;
import com.supplychain.user.model.User;
import com.supplychain.user.repository.UserRepository;
import com.supplychain.user.security.JwtService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Business logic for user registration, login authentication, and JWT token validation.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
    }

    /**
     * Registers a new user in MongoDB with a BCrypt-hashed password and issues a JWT.
     *
     * @param request validated registration payload
     * @return AuthResponse containing Bearer JWT and sanitized UserResponse
     */
    public AuthResponse register(RegisterRequest request) {
        // Normalize email to lowercase so duplicate checks are case-insensitive
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("Email is already registered: " + normalizedEmail);
        }

        // Default to SUPPLY_CHAIN_MANAGER if no explicit role was selected
        Role assignedRole = request.getRole() != null ? request.getRole() : Role.SUPPLY_CHAIN_MANAGER;
        User user = new User(
                request.getFullName().trim(),
                normalizedEmail,
                passwordEncoder.encode(request.getPassword()), // Hash password before persisting
                assignedRole,
                request.getDepartment() != null ? request.getDepartment().trim() : "Operations"
        );

        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        return new AuthResponse(token, jwtService.getJwtExpirationMs(), toResponse(saved));
    }

    /**
     * Authenticates an existing user via Spring Security's AuthenticationManager
     * and issues a fresh signed JWT token.
     *
     * @param request email and raw password
     * @return AuthResponse with token and user profile
     */
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        // Delegates password verification to DaoAuthenticationProvider + BCrypt
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.getPassword())
        );

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Invalid credentials"));

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, jwtService.getJwtExpirationMs(), toResponse(user));
    }

    /**
     * Checks whether a given JWT string is cryptographically valid and unexpired.
     *
     * @param token JWT string
     * @return true if valid
     */
    public boolean validateToken(String token) {
        return jwtService.isTokenValid(token);
    }

    /**
     * Maps a MongoDB User entity to a safe UserResponse DTO (excluding password hash).
     *
     * @param user MongoDB User document
     * @return sanitized UserResponse
     */
    public UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getDepartment(),
                user.isActive(),
                user.getCreatedAt()
        );
    }
}
