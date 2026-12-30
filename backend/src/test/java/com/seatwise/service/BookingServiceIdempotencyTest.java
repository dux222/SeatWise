package com.seatwise.service;

import com.seatwise.api.dto.ApiDtos.PaymentRequest;
import com.seatwise.api.error.ApiException;
import com.seatwise.domain.booking.Booking;
import com.seatwise.domain.booking.Payment;
import com.seatwise.domain.booking.PaymentStatus;
import com.seatwise.domain.event.Event;
import com.seatwise.domain.event.EventStatus;
import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import com.seatwise.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class BookingServiceIdempotencyTest {
    private final EventRepository events = mock(EventRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final SeatInventoryRepository seats = mock(SeatInventoryRepository.class);
    private final BookingRepository bookings = mock(BookingRepository.class);
    private final BookingSeatRepository bookingSeats = mock(BookingSeatRepository.class);
    private final PaymentRepository payments = mock(PaymentRepository.class);
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final BookingService service = new BookingService(events, users, seats, bookings, bookingSeats, payments, redis, 8);

    @Test
    void retryWithTheSameKeyReturnsTheOriginalPaymentWithoutProcessingAgain() {
        UUID userId = UUID.randomUUID();
        UUID bookingId = UUID.randomUUID();
        String key = "payment-request-123";
        Booking booking = booking(userId, bookingId);
        Payment payment = new Payment(booking, key, PaymentStatus.SUCCESS, "UPI",
                booking.getTotalAmount(), "DEMO-ORIGINAL");
        when(bookings.lockOwned(bookingId, userId)).thenReturn(Optional.of(booking));
        when(payments.findByIdempotencyKey(key)).thenReturn(Optional.of(payment));
        when(bookingSeats.findByBookingId(bookingId)).thenReturn(List.of());

        var result = service.pay(userId, bookingId, key, new PaymentRequest("SUCCESS", "UPI"));

        assertThat(result.status()).isEqualTo("SUCCESS");
        assertThat(result.providerReference()).isEqualTo("DEMO-ORIGINAL");
        assertThat(result.message()).contains("already processed");
        verify(payments, never()).save(any(Payment.class));
        verify(seats, never()).lockSeats(any(), any());
    }

    @Test
    void idempotencyKeyCannotBeReusedForAnotherBooking() {
        UUID userId = UUID.randomUUID();
        UUID requestedBookingId = UUID.randomUUID();
        UUID originalBookingId = UUID.randomUUID();
        String key = "payment-request-123";
        Booking requestedBooking = booking(userId, requestedBookingId);
        Booking originalBooking = booking(userId, originalBookingId);
        Payment payment = new Payment(originalBooking, key, PaymentStatus.SUCCESS, "UPI",
                originalBooking.getTotalAmount(), "DEMO-ORIGINAL");
        when(bookings.lockOwned(requestedBookingId, userId)).thenReturn(Optional.of(requestedBooking));
        when(payments.findByIdempotencyKey(key)).thenReturn(Optional.of(payment));

        assertThatThrownBy(() -> service.pay(userId, requestedBookingId, key,
                new PaymentRequest("SUCCESS", "UPI")))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getStatus().value()).isEqualTo(409));

        verify(payments, never()).save(any(Payment.class));
        verify(bookingSeats, never()).findByBookingId(any());
    }

    @Test
    void idempotencyKeyCannotBeReusedWithDifferentPaymentDetails() {
        UUID userId = UUID.randomUUID();
        UUID bookingId = UUID.randomUUID();
        String key = "payment-request-123";
        Booking booking = booking(userId, bookingId);
        Payment payment = new Payment(booking, key, PaymentStatus.SUCCESS, "UPI",
                booking.getTotalAmount(), "DEMO-ORIGINAL");
        when(bookings.lockOwned(bookingId, userId)).thenReturn(Optional.of(booking));
        when(payments.findByIdempotencyKey(key)).thenReturn(Optional.of(payment));

        assertThatThrownBy(() -> service.pay(userId, bookingId, key,
                new PaymentRequest("FAILURE", "UPI")))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getStatus().value()).isEqualTo(409));

        verify(payments, never()).save(any(Payment.class));
        verify(bookingSeats, never()).findByBookingId(any());
    }

    private static Booking booking(UUID userId, UUID bookingId) {
        AppUser user = new AppUser("Test", "Customer", "customer@example.test", "hash", UserRole.CUSTOMER);
        ReflectionTestUtils.setField(user, "id", userId);
        Event event = new Event("Test Event", "Music", "Description", "Hall", "Bengaluru",
                Instant.now().plusSeconds(86_400), null, EventStatus.PUBLISHED,
                new AppUser("Test", "Organizer", "organizer@example.test", "hash", UserRole.ORGANIZER));
        Booking booking = new Booking("SW-TEST1234", user, event, new BigDecimal("799.00"), Instant.now().plusSeconds(480));
        ReflectionTestUtils.setField(booking, "id", bookingId);
        return booking;
    }
}
