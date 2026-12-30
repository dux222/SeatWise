package com.seatwise.service;

import com.seatwise.api.dto.ApiDtos.*;
import com.seatwise.api.error.ApiException;
import com.seatwise.domain.event.Event;
import com.seatwise.domain.event.EventStatus;
import com.seatwise.domain.governance.*;
import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import com.seatwise.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class PlatformGovernanceService {
    private final UserRepository users;
    private final OrganizerApplicationRepository applications;
    private final EventRepository events;
    private final PlatformAuditLogRepository audit;

    public PlatformGovernanceService(UserRepository users, OrganizerApplicationRepository applications,
                                     EventRepository events, PlatformAuditLogRepository audit) {
        this.users = users;
        this.applications = applications;
        this.events = events;
        this.audit = audit;
    }

    @Transactional
    public OrganizerApplicationResponse apply(UUID applicantId, OrganizerApplicationRequest request) {
        AppUser applicant = user(applicantId);
        if (applicant.getRole() != UserRole.CUSTOMER) {
            throw ApiException.conflict("Only customer accounts can apply for organizer access.");
        }
        String organizationName = request.organizationName().trim();
        String description = request.description().trim();
        OrganizerApplication application = applications.findByApplicantId(applicantId).orElse(null);
        if (application == null) {
            application = applications.save(new OrganizerApplication(applicant, organizationName, description));
        } else if (application.getStatus() == OrganizerApplicationStatus.REJECTED) {
            application.resubmit(organizationName, description);
        } else {
            throw ApiException.conflict(application.getStatus() == OrganizerApplicationStatus.APPROVED
                    ? "This application was already approved." : "You already have an application awaiting review.");
        }
        return application(application);
    }

    @Transactional(readOnly = true)
    public OrganizerApplicationResponse myApplication(UUID applicantId) {
        return applications.findByApplicantId(applicantId).map(this::application).orElse(null);
    }

    @Transactional(readOnly = true)
    public List<OrganizerApplicationResponse> pendingApplications() {
        return applications.findByStatusOrderBySubmittedAtAsc(OrganizerApplicationStatus.PENDING)
                .stream().map(this::application).toList();
    }

    @Transactional
    public OrganizerApplicationResponse decideApplication(UUID applicationId, UUID adminId,
                                                           OrganizerApplicationDecision decision) {
        OrganizerApplication application = applications.findById(applicationId)
                .orElseThrow(() -> ApiException.notFound("Organizer application not found."));
        if (application.getStatus() != OrganizerApplicationStatus.PENDING) {
            throw ApiException.conflict("This application has already been reviewed.");
        }
        OrganizerApplicationStatus status;
        try {
            status = OrganizerApplicationStatus.valueOf(decision.decision().trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw ApiException.badRequest("Decision must be APPROVED or REJECTED.");
        }
        if (status == OrganizerApplicationStatus.PENDING) {
            throw ApiException.badRequest("Decision must be APPROVED or REJECTED.");
        }
        String note = decision.note() == null ? null : decision.note().trim();
        if (status == OrganizerApplicationStatus.REJECTED && (note == null || note.isBlank())) {
            throw ApiException.badRequest("Add a short reason when rejecting an application.");
        }
        AppUser admin = user(adminId);
        if (status == OrganizerApplicationStatus.APPROVED) application.getApplicant().promoteToOrganizer();
        application.review(status, admin, note);
        audit.save(new PlatformAuditLog(admin, "ORGANIZER_APPLICATION_" + status.name(),
                "ORGANIZER_APPLICATION", application.getId(), note));
        return application(application);
    }

    @Transactional(readOnly = true)
    public List<ManagedEventResponse> managedEvents() {
        return events.findAll().stream().map(this::managedEvent).toList();
    }

    @Transactional
    public ManagedEventResponse moderateEvent(UUID eventId, UUID adminId, EventModerationRequest request) {
        Event event = events.findById(eventId).orElseThrow(() -> ApiException.notFound("Event not found."));
        AppUser admin = user(adminId);
        EventStatus status = switch (request.action().trim().toUpperCase(Locale.ROOT)) {
            case "HIDE" -> EventStatus.DRAFT;
            case "RESTORE" -> EventStatus.PUBLISHED;
            case "REMOVE" -> EventStatus.CANCELLED;
            default -> throw ApiException.badRequest("Action must be HIDE, RESTORE, or REMOVE.");
        };
        if (event.getStatus() == EventStatus.CANCELLED && status != EventStatus.CANCELLED) {
            throw ApiException.conflict("A removed event cannot be restored from this console.");
        }
        if (event.getStatus() == status) throw ApiException.conflict("The event already has that status.");
        String reason = request.reason().trim();
        event.moderate(status, reason);
        audit.save(new PlatformAuditLog(admin, "EVENT_" + request.action().trim().toUpperCase(Locale.ROOT),
                "EVENT", event.getId(), reason));
        return managedEvent(event);
    }

    @Transactional(readOnly = true)
    public List<AuditLogResponse> recentAudit() {
        return audit.findTop50ByOrderByCreatedAtDesc().stream()
                .map(row -> new AuditLogResponse(row.getId(), row.getActor().getFullName(), row.getAction(),
                        row.getTargetType(), row.getTargetId(), row.getReason(), row.getCreatedAt()))
                .toList();
    }

    private AppUser user(UUID id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found."));
    }

    private OrganizerApplicationResponse application(OrganizerApplication row) {
        AppUser applicant = row.getApplicant();
        return new OrganizerApplicationResponse(row.getId(), applicant.getId(), applicant.getFullName(),
                applicant.getEmail(), row.getOrganizationName(), row.getDescription(), row.getStatus().name(),
                row.getSubmittedAt(), row.getReviewedAt(), row.getReviewNote());
    }

    private ManagedEventResponse managedEvent(Event event) {
        return new ManagedEventResponse(event.getId(), event.getTitle(), event.getCategory(), event.getCity(),
                event.getEventDate(), event.getStatus().name(), event.getOrganizer().getFullName(),
                event.getOrganizer().getEmail(), event.getModerationNote(), event.getCreatedAt());
    }
}
