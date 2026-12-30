package com.seatwise.config;

import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import com.seatwise.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AdminBootstrapInitializer {
    @Bean
    CommandLineRunner bootstrapAdmin(UserRepository users, PasswordEncoder encoder,
                                     @Value("${app.bootstrap.admin-email:}") String email,
                                     @Value("${app.bootstrap.admin-password:}") String password) {
        return args -> {
            String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
            String bootstrapPassword = password == null ? "" : password;
            if (normalizedEmail.isEmpty() && bootstrapPassword.isEmpty()) return;
            if (normalizedEmail.isEmpty() || bootstrapPassword.isBlank()) {
                throw new IllegalStateException("Set both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD, or leave both unset.");
            }
            if (bootstrapPassword.length() < 12) {
                throw new IllegalStateException("BOOTSTRAP_ADMIN_PASSWORD must contain at least 12 characters.");
            }

            var existing = users.findByEmailIgnoreCase(normalizedEmail);
            if (existing.isPresent()) {
                if (existing.get().getRole() != UserRole.ADMIN) {
                    throw new IllegalStateException("The bootstrap admin email already belongs to a non-admin account.");
                }
                return;
            }
            users.save(new AppUser("SeatWise", "Admin", normalizedEmail, encoder.encode(bootstrapPassword), UserRole.ADMIN));
        };
    }
}
