package com.seatwise.config;

import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import com.seatwise.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AdminBootstrapInitializerTest {
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final AdminBootstrapInitializer initializer = new AdminBootstrapInitializer();

    @Test
    void createsAdminOnlyWhenBootstrapCredentialsAreProvided() throws Exception {
        when(users.findByEmailIgnoreCase("owner@example.test")).thenReturn(Optional.empty());
        when(encoder.encode("A-long-unique-password-2026")).thenReturn("bcrypt-hash");
        CommandLineRunner runner = initializer.bootstrapAdmin(users, encoder,
                " Owner@Example.Test ", "A-long-unique-password-2026");

        runner.run();

        verify(users).save(argThat(user -> user.getRole() == UserRole.ADMIN
                && user.getEmail().equals("owner@example.test")
                && user.getPasswordHash().equals("bcrypt-hash")));
    }

    @Test
    void rejectsPartialOrWeakBootstrapCredentials() {
        assertThatThrownBy(() -> initializer.bootstrapAdmin(users, encoder, "owner@example.test", "short").run())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 12 characters");
        assertThatThrownBy(() -> initializer.bootstrapAdmin(users, encoder, "owner@example.test", "").run())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Set both");
        verifyNoInteractions(users, encoder);
    }

    @Test
    void existingAdminIsLeftUntouchedOnRestart() throws Exception {
        AppUser existing = new AppUser("SeatWise", "Admin", "owner@example.test", "old-hash", UserRole.ADMIN);
        when(users.findByEmailIgnoreCase("owner@example.test")).thenReturn(Optional.of(existing));

        initializer.bootstrapAdmin(users, encoder, "owner@example.test", "A-long-unique-password-2026").run();

        verify(users, never()).save(any(AppUser.class));
        verifyNoInteractions(encoder);
    }
}
