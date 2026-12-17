package com.supplychain.user.repository;

import com.supplychain.user.model.User;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

/**
 * Spring Data MongoDB repository for performing CRUD and lookup queries
 * against the "users" collection.
 */
public interface UserRepository extends MongoRepository<User, String> {

    /**
     * Finds a user document by their normalized lowercase email address.
     *
     * @param email user's email address
     * @return Optional containing the User if found
     */
    Optional<User> findByEmail(String email);

    /**
     * Checks whether an account already exists with the given email.
     *
     * @param email email address to check
     * @return true if email is already registered
     */
    boolean existsByEmail(String email);
}
