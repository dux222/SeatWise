package com.seatwise.domain.user;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "app_users")
public class AppUser {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(name = "first_name", nullable = false, length = 80) private String firstName;
    @Column(name = "last_name", nullable = false, length = 80) private String lastName;
    @Column(nullable = false, unique = true, length = 180) private String email;
    @Column(name = "password_hash", nullable = false, length = 100) private String passwordHash;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 24) private UserRole role;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    protected AppUser() {}
    public AppUser(String firstName, String lastName, String email, String passwordHash, UserRole role) {
        this.firstName = firstName; this.lastName = lastName; this.email = email.toLowerCase(); this.passwordHash = passwordHash; this.role = role;
    }
    public UUID getId() { return id; }
    public String getFirstName() { return firstName; }
    public String getLastName() { return lastName; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public UserRole getRole() { return role; }
    public Instant getCreatedAt() { return createdAt; }
    public String getFullName() { return firstName + " " + lastName; }
    public void promoteToOrganizer() { this.role = UserRole.ORGANIZER; }
}
