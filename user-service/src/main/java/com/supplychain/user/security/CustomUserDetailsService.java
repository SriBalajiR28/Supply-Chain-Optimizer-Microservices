package com.supplychain.user.security;

import com.supplychain.user.model.User;
import com.supplychain.user.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Bridges MongoDB User documents with Spring Security's UserDetailsService
 * so AuthenticationManager can verify login credentials and load role authorities.
 */
@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    /**
     * Injects UserRepository for looking up accounts by email.
     *
     * @param userRepository MongoDB user repository
     */
    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Loads a user from MongoDB by email and maps their Role to a Spring Security
     * GrantedAuthority prefixed with "ROLE_" (required by @PreAuthorize hasRole checks).
     *
     * @param email normalized login email
     * @return Spring Security UserDetails object
     * @throws UsernameNotFoundException when no user exists for the email
     */
    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

        // Build Spring Security's User principal with BCrypt password hash and ROLE_<NAME> authority
        return new org.springframework.security.core.userdetails.User(
                user.getEmail(),
                user.getPassword(),
                user.isActive(),
                true,
                true,
                true,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        );
    }
}
