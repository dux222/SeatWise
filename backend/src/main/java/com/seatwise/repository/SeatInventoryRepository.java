package com.seatwise.repository;
import com.seatwise.domain.booking.*; import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*; import org.springframework.data.repository.query.Param;
import java.time.Instant; import java.util.*;
public interface SeatInventoryRepository extends JpaRepository<SeatInventory,UUID> {
 List<SeatInventory> findByEventIdOrderBySeatCodeAsc(UUID eventId);
 List<SeatInventory> findByEventIdOrderByRowLabelAscSeatNumberAsc(UUID eventId);
 long countByEventIdAndStatus(UUID eventId,SeatStatus status);
 long countByStatus(SeatStatus status);
 @Query("select count(s) from SeatInventory s where s.event.organizer.id = :organizerId and s.status = :status")
 long countByOrganizerAndStatus(@Param("organizerId") UUID organizerId,@Param("status") SeatStatus status);
 @Lock(LockModeType.PESSIMISTIC_WRITE)
 @Query("select s from SeatInventory s where s.event.id = :eventId and s.seatCode in :codes order by s.seatCode")
 List<SeatInventory> lockSeats(@Param("eventId") UUID eventId,@Param("codes") Collection<String> codes);
 @Lock(LockModeType.PESSIMISTIC_WRITE)
 @Query("select s from SeatInventory s where s.status = :status and s.holdExpiresAt < :now")
 List<SeatInventory> lockExpired(@Param("status") SeatStatus status,@Param("now") Instant now);
 List<SeatInventory> findByActiveBookingId(UUID bookingId);
}
