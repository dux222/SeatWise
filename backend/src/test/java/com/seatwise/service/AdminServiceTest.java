package com.seatwise.service;

import com.seatwise.domain.booking.BookingStatus;
import com.seatwise.domain.booking.SeatStatus;
import com.seatwise.domain.event.EventStatus;
import com.seatwise.repository.BookingRepository;
import com.seatwise.repository.EventRepository;
import com.seatwise.repository.SeatInventoryRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class AdminServiceTest {
    private final EventRepository events = mock(EventRepository.class);
    private final BookingRepository bookings = mock(BookingRepository.class);
    private final SeatInventoryRepository seats = mock(SeatInventoryRepository.class);
    private final AdminService service = new AdminService(events, bookings, seats);

    @Test
    void organizerSummaryUsesOnlyTheRequestedOrganizersData() {
        UUID organizerId = UUID.randomUUID();
        when(events.countByOrganizerAndStatus(organizerId, EventStatus.PUBLISHED)).thenReturn(2L);
        when(bookings.countByOrganizerAndStatus(organizerId, BookingStatus.CONFIRMED)).thenReturn(5L);
        when(bookings.countByOrganizerAndStatus(organizerId, BookingStatus.PENDING_PAYMENT)).thenReturn(1L);
        when(bookings.revenueByOrganizerAndStatus(organizerId, BookingStatus.CONFIRMED)).thenReturn(new BigDecimal("3495.00"));
        when(seats.countByOrganizerAndStatus(organizerId, SeatStatus.AVAILABLE)).thenReturn(40L);
        when(seats.countByOrganizerAndStatus(organizerId, SeatStatus.HELD)).thenReturn(3L);
        when(seats.countByOrganizerAndStatus(organizerId, SeatStatus.BOOKED)).thenReturn(5L);

        var summary = service.organizerSummary(organizerId);

        assertThat(summary.publishedEvents()).isEqualTo(2);
        assertThat(summary.confirmedBookings()).isEqualTo(5);
        assertThat(summary.pendingBookings()).isEqualTo(1);
        assertThat(summary.grossRevenue()).isEqualByComparingTo("3495.00");
        assertThat(summary.availableSeats()).isEqualTo(40);
        assertThat(summary.heldSeats()).isEqualTo(3);
        assertThat(summary.bookedSeats()).isEqualTo(5);
        verify(events).countByOrganizerAndStatus(organizerId, EventStatus.PUBLISHED);
        verify(bookings).countByOrganizerAndStatus(organizerId, BookingStatus.CONFIRMED);
        verify(bookings).countByOrganizerAndStatus(organizerId, BookingStatus.PENDING_PAYMENT);
        verify(bookings).revenueByOrganizerAndStatus(organizerId, BookingStatus.CONFIRMED);
        verify(seats).countByOrganizerAndStatus(organizerId, SeatStatus.AVAILABLE);
        verify(seats).countByOrganizerAndStatus(organizerId, SeatStatus.HELD);
        verify(seats).countByOrganizerAndStatus(organizerId, SeatStatus.BOOKED);
        verifyNoMoreInteractions(events, bookings, seats);
    }
}
