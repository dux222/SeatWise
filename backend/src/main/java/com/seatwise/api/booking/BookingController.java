package com.seatwise.api.booking;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.security.SeatWisePrincipal; import com.seatwise.service.BookingService; import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.*;
@RestController @RequestMapping("/api/v1")
public class BookingController {
 private final BookingService bookings; public BookingController(BookingService bookings){this.bookings=bookings;}
 @PostMapping("/events/{eventId}/holds") public BookingResponse hold(@PathVariable UUID eventId,@Valid @RequestBody HoldRequest request,@AuthenticationPrincipal SeatWisePrincipal user){return bookings.createHold(user.getId(),eventId,request.seatCodes());}
 @GetMapping("/bookings/mine") public List<BookingResponse> mine(@AuthenticationPrincipal SeatWisePrincipal user){return bookings.myBookings(user.getId());}
 @PostMapping("/bookings/{id}/payment") public PaymentResponse pay(@PathVariable UUID id,@RequestHeader(value="Idempotency-Key",required=false) String key,@Valid @RequestBody PaymentRequest request,@AuthenticationPrincipal SeatWisePrincipal user){return bookings.pay(user.getId(),id,key,request);}
 @DeleteMapping("/bookings/{id}/hold") public BookingResponse release(@PathVariable UUID id,@AuthenticationPrincipal SeatWisePrincipal user){return bookings.releaseHold(user.getId(),id);}
 @PostMapping("/bookings/{id}/cancel") public BookingResponse cancel(@PathVariable UUID id,@AuthenticationPrincipal SeatWisePrincipal user){return bookings.cancel(user.getId(),id);}
}
