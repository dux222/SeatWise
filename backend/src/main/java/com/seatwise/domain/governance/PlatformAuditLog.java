package com.seatwise.domain.governance;

import com.seatwise.domain.user.AppUser;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "platform_audit_log")
public class PlatformAuditLog {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "actor_id", nullable = false) private AppUser actor;
    @Column(nullable = false, length = 40) private String action;
    @Column(name = "target_type", nullable = false, length = 32) private String targetType;
    @Column(name = "target_id", nullable = false) private UUID targetId;
    @Column(length = 1000) private String reason;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    protected PlatformAuditLog() {}
    public PlatformAuditLog(AppUser actor, String action, String targetType, UUID targetId, String reason) {
        this.actor = actor;
        this.action = action;
        this.targetType = targetType;
        this.targetId = targetId;
        this.reason = reason;
    }
    public UUID getId() { return id; }
    public AppUser getActor() { return actor; }
    public String getAction() { return action; }
    public String getTargetType() { return targetType; }
    public UUID getTargetId() { return targetId; }
    public String getReason() { return reason; }
    public Instant getCreatedAt() { return createdAt; }
}
