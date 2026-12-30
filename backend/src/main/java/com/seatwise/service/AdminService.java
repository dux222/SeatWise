package com.seatwise.service;
import com.seatwise.api.dto.ApiDtos.AdminSummary; import com.seatwise.domain.booking.*; import com.seatwise.domain.event.EventStatus; import com.seatwise.repository.*;
import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import java.math.BigDecimal; import java.util.UUID;
@Service
public class AdminService {
 private final EventRepository events; private final BookingRepository bookings; private final SeatInventoryRepository seats;
 public AdminService(EventRepository events,BookingRepository bookings,SeatInventoryRepository seats){this.events=events;this.bookings=bookings;this.seats=seats;}
 @Transactional(readOnly=true) public AdminSummary summary(){return new AdminSummary(events.countByStatus(EventStatus.PUBLISHED),bookings.countByStatus(BookingStatus.CONFIRMED),bookings.countByStatus(BookingStatus.PENDING_PAYMENT),bookings.revenueByStatus(BookingStatus.CONFIRMED),seats.countByStatus(SeatStatus.AVAILABLE),seats.countByStatus(SeatStatus.HELD),seats.countByStatus(SeatStatus.BOOKED));}
 @Transactional(readOnly=true) public AdminSummary organizerSummary(UUID organizerId){return new AdminSummary(events.countByOrganizerAndStatus(organizerId,EventStatus.PUBLISHED),bookings.countByOrganizerAndStatus(organizerId,BookingStatus.CONFIRMED),bookings.countByOrganizerAndStatus(organizerId,BookingStatus.PENDING_PAYMENT),bookings.revenueByOrganizerAndStatus(organizerId,BookingStatus.CONFIRMED),seats.countByOrganizerAndStatus(organizerId,SeatStatus.AVAILABLE),seats.countByOrganizerAndStatus(organizerId,SeatStatus.HELD),seats.countByOrganizerAndStatus(organizerId,SeatStatus.BOOKED));}
}
