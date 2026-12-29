package com.seatwise.repository;
import com.seatwise.domain.booking.BookingSeat; import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
public interface BookingSeatRepository extends JpaRepository<BookingSeat,UUID> { List<BookingSeat> findByBookingId(UUID bookingId); }
