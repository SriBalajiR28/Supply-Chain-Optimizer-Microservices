package com.supplychain.user.service;

import com.supplychain.user.dto.UserResponse;
import com.supplychain.user.model.Role;
import com.supplychain.user.model.User;
import com.supplychain.user.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.NoSuchElementException;

/**
 * Business logic for listing users, reading user profiles, and updating RBAC roles.
 */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final AuthService authService;

    public UserService(UserRepository userRepository, AuthService authService) {
        this.userRepository = userRepository;
        this.authService = authService;
    }

    /**
     * Fetches every registered user and strips password hashes before returning.
     */
    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(authService::toResponse)
                .toList();
    }

    /**
     * Looks up the currently authenticated user's profile by email.
     */
    public UserResponse getByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("User not found: " + email));
        return authService.toResponse(user);
    }

    /**
     * Looks up a user by MongoDB document ID.
     */
    public UserResponse getById(String id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("User not found with id: " + id));
        return authService.toResponse(user);
    }

    /**
     * Updates a user's assigned RBAC role in MongoDB (restricted to ADMIN).
     */
    public UserResponse updateRole(String id, Role newRole) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("User not found with id: " + id));
        user.setRole(newRole);
        return authService.toResponse(userRepository.save(user));
    }
}
