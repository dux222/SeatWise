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

class BookingStateTest {
    private AppUser user() { return new AppUser("Test", "User", "test@example.com", "hash", UserRole.CUSTOMER); }
    private Event event() { return new Event("Test Event", "Music", "Description", "Hall", "Bengaluru", Instant.now().plusSeconds(3600), null, EventStatus.PUBLISHED, user()); }

    @Test void bookingConfirmationClearsTheHoldExpiry() {
        Booking booking = new Booking("SW-TEST1234", user(), event(), new BigDecimal("799.00"), Instant.now().plusSeconds(300));
        booking.confirm();
        assertThat(booking.getStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(booking.getExpiresAt()).isNull();
    }

    @Test void failedPaymentAndExpiryAreTerminalStates() {
        Booking failed = new Booking("SW-FAIL1234", user(), event(), new BigDecimal("499.00"), Instant.now().plusSeconds(300));
        failed.failPayment();
        assertThat(failed.getStatus()).isEqualTo(BookingStatus.PAYMENT_FAILED);
        Booking expired = new Booking("SW-EXP1234", user(), event(), new BigDecimal("499.00"), Instant.now().plusSeconds(300));
        expired.expire();
        assertThat(expired.getStatus()).isEqualTo(BookingStatus.EXPIRED);
        assertThat(expired.getExpiresAt()).isNull();
    }
}
