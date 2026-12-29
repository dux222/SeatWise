package com.seatwise.service;
import org.springframework.scheduling.annotation.Scheduled; import org.springframework.stereotype.Component;
@Component
public class HoldExpiryScheduler {
 private final BookingService bookings;
 public HoldExpiryScheduler(BookingService bookings){this.bookings=bookings;}
 @Scheduled(fixedDelayString="${app.holds.expiry-sweep-ms:15000}") public void expireHolds(){bookings.expireStaleHolds();}
}
