package com.seatwise.repository;

import com.seatwise.domain.governance.OrganizerApplication;
import com.seatwise.domain.governance.OrganizerApplicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrganizerApplicationRepository extends JpaRepository<OrganizerApplication, UUID> {
    Optional<OrganizerApplication> findByApplicantId(UUID applicantId);
    List<OrganizerApplication> findByStatusOrderBySubmittedAtAsc(OrganizerApplicationStatus status);
}
