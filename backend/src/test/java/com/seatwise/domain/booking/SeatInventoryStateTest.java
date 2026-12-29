package com.seatwise.domain.booking;

import com.seatwise.domain.event.Event;
import com.seatwise.domain.event.EventStatus;
import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;

class SeatInventoryStateTest {
    @Test void seatMovesFromAvailableToHeldBookedAndReleased() {
        AppUser organizer = new AppUser("Demo", "Organizer", "organizer@example.com", "hash", UserRole.ORGANIZER);
        Event event = new Event("Test Event", "Music", "Description", "Hall", "Bengaluru", Instant.now().plusSeconds(3600), null, EventStatus.PUBLISHED, organizer);
        SeatInventory seat = new SeatInventory(event, "A1", "PREMIUM", "A", 1, new BigDecimal("999.00"));
        UUID userId = UUID.randomUUID(); UUID bookingId = UUID.randomUUID(); Instant expiry = Instant.now().plusSeconds(480);
        assertThat(seat.getStatus()).isEqualTo(SeatStatus.AVAILABLE);
        seat.hold(userId, bookingId, expiry);
        assertThat(seat.getStatus()).isEqualTo(SeatStatus.HELD);
        assertThat(seat.getActiveBookingId()).isEqualTo(bookingId);
        seat.book();
        assertThat(seat.getStatus()).isEqualTo(SeatStatus.BOOKED);
        seat.release();
        assertThat(seat.getStatus()).isEqualTo(SeatStatus.AVAILABLE);
        assertThat(seat.getActiveBookingId()).isNull();
        assertThat(seat.getHoldExpiresAt()).isNull();
    }
}
