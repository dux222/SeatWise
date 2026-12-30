package com.seatwise.domain.governance;

import com.seatwise.domain.user.AppUser;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "organizer_applications")
public class OrganizerApplication {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @OneToOne(fetch = FetchType.LAZY) @JoinColumn(name = "applicant_id", nullable = false, unique = true) private AppUser applicant;
    @Column(name = "organization_name", nullable = false, length = 180) private String organizationName;
    @Column(nullable = false, columnDefinition = "text") private String description;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private OrganizerApplicationStatus status = OrganizerApplicationStatus.PENDING;
    @Column(name = "submitted_at", nullable = false) private Instant submittedAt = Instant.now();
    @Column(name = "reviewed_at") private Instant reviewedAt;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "reviewed_by") private AppUser reviewedBy;
    @Column(name = "review_note", length = 1000) private String reviewNote;

    protected OrganizerApplication() {}
    public OrganizerApplication(AppUser applicant, String organizationName, String description) {
        this.applicant = applicant;
        this.organizationName = organizationName;
        this.description = description;
    }
    public UUID getId() { return id; }
    public AppUser getApplicant() { return applicant; }
    public String getOrganizationName() { return organizationName; }
    public String getDescription() { return description; }
    public OrganizerApplicationStatus getStatus() { return status; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Instant getReviewedAt() { return reviewedAt; }
    public AppUser getReviewedBy() { return reviewedBy; }
    public String getReviewNote() { return reviewNote; }

    public void resubmit(String organizationName, String description) {
        this.organizationName = organizationName;
        this.description = description;
        this.status = OrganizerApplicationStatus.PENDING;
        this.submittedAt = Instant.now();
        this.reviewedAt = null;
        this.reviewedBy = null;
        this.reviewNote = null;
    }
    public void review(OrganizerApplicationStatus decision, AppUser reviewer, String note) {
        this.status = decision;
        this.reviewedBy = reviewer;
        this.reviewedAt = Instant.now();
        this.reviewNote = note;
    }
}
