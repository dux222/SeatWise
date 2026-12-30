package com.seatwise.repository;
import com.seatwise.domain.event.Event; import com.seatwise.domain.event.EventStatus;
import org.springframework.data.jpa.repository.JpaRepository; import org.springframework.data.jpa.repository.Query; import org.springframework.data.repository.query.Param; import java.util.*;
public interface EventRepository extends JpaRepository<Event,UUID> {
 List<Event> findByStatusOrderByEventDateAsc(EventStatus status);
 long countByStatus(EventStatus status);
 @Query("select count(e) from Event e where e.organizer.id = :organizerId and e.status = :status")
 long countByOrganizerAndStatus(@Param("organizerId") UUID organizerId,@Param("status") EventStatus status);
 @Query("select e from Event e where e.organizer.id = :organizerId order by e.createdAt desc")
 List<Event> findOwnedByOrganizer(@Param("organizerId") UUID organizerId);
}
