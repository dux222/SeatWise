
package com.seatwise.repository;

import com.seatwise.domain.event.Event;
import com.seatwise.domain.event.EventStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID> {

    List<Event> findByStatusOrderByEventDateAsc(EventStatus status);

    List<Event> findByOrganizer_IdOrderByEventDateAsc(UUID organizerId);

    long countByStatus(EventStatus status);
}
