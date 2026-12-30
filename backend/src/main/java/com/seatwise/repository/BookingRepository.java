package com.seatwise.repository;
import com.seatwise.domain.booking.*; import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*; import org.springframework.data.repository.query.Param;
import java.math.BigDecimal; import java.util.*;
public interface BookingRepository extends JpaRepository<Booking,UUID> {
 List<Booking> findByUserIdOrderByCreatedAtDesc(UUID userId);
 @Lock(LockModeType.PESSIMISTIC_WRITE) @Query("select b from Booking b where b.id = :id and b.user.id = :userId") Optional<Booking> lockOwned(@Param("id") UUID id,@Param("userId") UUID userId);
 long countByStatus(BookingStatus status);
 @Query("select count(b) from Booking b where b.event.organizer.id = :organizerId and b.status = :status")
 long countByOrganizerAndStatus(@Param("organizerId") UUID organizerId,@Param("status") BookingStatus status);
 List<Booking> findByStatusAndExpiresAtBeforeOrderByExpiresAtAsc(BookingStatus status,java.time.Instant now);
 @Query("select coalesce(sum(b.totalAmount),0) from Booking b where b.status = :status") BigDecimal revenueByStatus(@Param("status") BookingStatus status);
 @Query("select coalesce(sum(b.totalAmount),0) from Booking b where b.event.organizer.id = :organizerId and b.status = :status")
 BigDecimal revenueByOrganizerAndStatus(@Param("organizerId") UUID organizerId,@Param("status") BookingStatus status);
}
