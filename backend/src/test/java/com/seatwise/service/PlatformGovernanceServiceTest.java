package com.seatwise.service;

import com.seatwise.api.dto.ApiDtos.EventModerationRequest;
import com.seatwise.api.dto.ApiDtos.OrganizerApplicationDecision;
import com.seatwise.api.dto.ApiDtos.OrganizerApplicationRequest;
import com.seatwise.domain.event.Event;
import com.seatwise.domain.event.EventStatus;
import com.seatwise.domain.governance.OrganizerApplication;
import com.seatwise.domain.governance.PlatformAuditLog;
import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import com.seatwise.repository.*;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class PlatformGovernanceServiceTest {
    private final UserRepository users = mock(UserRepository.class);
    private final OrganizerApplicationRepository applications = mock(OrganizerApplicationRepository.class);
    private final EventRepository events = mock(EventRepository.class);
    private final PlatformAuditLogRepository audit = mock(PlatformAuditLogRepository.class);
    private final PlatformGovernanceService service = new PlatformGovernanceService(users, applications, events, audit);

    @Test
    void customerCanApplyAndApplicationBeginsPending() {
        UUID customerId = UUID.randomUUID();
        AppUser customer = new AppUser("Test", "Customer", "customer@example.test", "hash", UserRole.CUSTOMER);
        when(users.findById(customerId)).thenReturn(Optional.of(customer));
        when(applications.findByApplicantId(customerId)).thenReturn(Optional.empty());
        when(applications.save(any(OrganizerApplication.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.apply(customerId, new OrganizerApplicationRequest("Northside Events", "Live music and community events."));

        assertThat(result.status()).isEqualTo("PENDING");
        assertThat(result.organizationName()).isEqualTo("Northside Events");
        verify(applications).save(any(OrganizerApplication.class));
    }

    @Test
    void adminApprovalPromotesApplicantAndWritesAuditEntry() {
        UUID applicationId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        AppUser applicant = new AppUser("Test", "Applicant", "applicant@example.test", "hash", UserRole.CUSTOMER);
        AppUser admin = new AppUser("SeatWise", "Admin", "admin@example.test", "hash", UserRole.ADMIN);
        OrganizerApplication application = new OrganizerApplication(applicant, "Northside Events", "Community shows.");
        when(applications.findById(applicationId)).thenReturn(Optional.of(application));
        when(users.findById(adminId)).thenReturn(Optional.of(admin));
        when(audit.save(any(PlatformAuditLog.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.decideApplication(applicationId, adminId, new OrganizerApplicationDecision("APPROVED", "Verified."));

        assertThat(result.status()).isEqualTo("APPROVED");
        assertThat(applicant.getRole()).isEqualTo(UserRole.ORGANIZER);
        verify(audit).save(any(PlatformAuditLog.class));
    }

    @Test
    void adminCanHideEventAndTheReasonIsStored() {
        UUID eventId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        AppUser organizer = new AppUser("Test", "Organizer", "organizer@example.test", "hash", UserRole.ORGANIZER);
        AppUser admin = new AppUser("SeatWise", "Admin", "admin@example.test", "hash", UserRole.ADMIN);
        Event event = new Event("Test Event", "Music", "Description", "Hall", "Bengaluru",
                Instant.now().plusSeconds(86400), null, EventStatus.PUBLISHED, organizer);
        when(events.findById(eventId)).thenReturn(Optional.of(event));
        when(users.findById(adminId)).thenReturn(Optional.of(admin));
        when(audit.save(any(PlatformAuditLog.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.moderateEvent(eventId, adminId, new EventModerationRequest("HIDE", "Needs review."));

        assertThat(event.getStatus()).isEqualTo(EventStatus.DRAFT);
        assertThat(event.getModerationNote()).isEqualTo("Needs review.");
        assertThat(result.status()).isEqualTo("DRAFT");
        verify(audit).save(any(PlatformAuditLog.class));
    }

    @Test
    void adminCanRemoveEventWithoutDeletingItsRecord() {
        UUID eventId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        AppUser organizer = new AppUser("Test", "Organizer", "organizer2@example.test", "hash", UserRole.ORGANIZER);
        AppUser admin = new AppUser("SeatWise", "Admin", "admin2@example.test", "hash", UserRole.ADMIN);
        Event event = new Event("Test Event", "Music", "Description", "Hall", "Bengaluru",
                Instant.now().plusSeconds(86400), null, EventStatus.PUBLISHED, organizer);
        when(events.findById(eventId)).thenReturn(Optional.of(event));
        when(users.findById(adminId)).thenReturn(Optional.of(admin));
        when(audit.save(any(PlatformAuditLog.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.moderateEvent(eventId, adminId, new EventModerationRequest("REMOVE", "Policy violation."));

        assertThat(event.getStatus()).isEqualTo(EventStatus.CANCELLED);
        assertThat(result.status()).isEqualTo("CANCELLED");
        verify(audit).save(any(PlatformAuditLog.class));
    }
}
