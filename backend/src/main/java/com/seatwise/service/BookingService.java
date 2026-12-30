package com.seatwise.service;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.api.error.ApiException; import com.seatwise.domain.booking.*; import com.seatwise.domain.event.*; import com.seatwise.domain.user.AppUser; import com.seatwise.repository.*;
import org.springframework.beans.factory.annotation.Value; import org.springframework.data.redis.core.StringRedisTemplate; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
import java.math.*; import java.time.*; import java.util.*; import java.util.concurrent.TimeUnit;
@Service
public class BookingService {
 private final EventRepository events; private final UserRepository users; private final SeatInventoryRepository seats; private final BookingRepository bookings; private final BookingSeatRepository bookingSeats; private final PaymentRepository payments; private final StringRedisTemplate redis;
 private final long holdMinutes;
 public BookingService(EventRepository events,UserRepository users,SeatInventoryRepository seats,BookingRepository bookings,BookingSeatRepository bookingSeats,PaymentRepository payments,StringRedisTemplate redis,@Value("${app.holds.duration-minutes:8}") long holdMinutes){this.events=events;this.users=users;this.seats=seats;this.bookings=bookings;this.bookingSeats=bookingSeats;this.payments=payments;this.redis=redis;this.holdMinutes=holdMinutes;}
 @Transactional public BookingResponse createHold(UUID userId,UUID eventId,List<String> requestedCodes){
  if(requestedCodes==null||requestedCodes.isEmpty()||requestedCodes.size()>8)throw ApiException.badRequest("Select between 1 and 8 seats");
  List<String> codes=requestedCodes.stream().map(String::trim).distinct().sorted().toList();if(codes.size()!=requestedCodes.size())throw ApiException.badRequest("Duplicate seat codes were supplied");
  Event event=events.findById(eventId).filter(e->e.getStatus()==EventStatus.PUBLISHED).orElseThrow(()->ApiException.notFound("Event not found"));
  if(!event.getEventDate().isAfter(Instant.now()))throw ApiException.conflict("This event has already started");
  List<SeatInventory> locked=seats.lockSeats(eventId,codes);if(locked.size()!=codes.size())throw ApiException.badRequest("One or more selected seats do not exist");
  Instant now=Instant.now();
  for(SeatInventory seat:locked){if(seat.getStatus()==SeatStatus.HELD&&seat.getHoldExpiresAt()!=null&&!seat.getHoldExpiresAt().isAfter(now))seat.release();if(seat.getStatus()!=SeatStatus.AVAILABLE)throw ApiException.conflict("Seat "+seat.getSeatCode()+" is no longer available. Please refresh the seat map.");}
  AppUser user=users.findById(userId).orElseThrow(()->ApiException.notFound("User not found"));
  BigDecimal total=locked.stream().map(SeatInventory::getPrice).reduce(BigDecimal.ZERO,BigDecimal::add).setScale(2,RoundingMode.HALF_UP);
  Instant expires=now.plus(holdMinutes,java.time.temporal.ChronoUnit.MINUTES);String ref="SW-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
  Booking booking=bookings.save(new Booking(ref,user,event,total,expires));
  List<BookingSeat> lines=new ArrayList<>();for(SeatInventory seat:locked){seat.hold(userId,booking.getId(),expires);lines.add(new BookingSeat(booking,seat));}seats.saveAll(locked);bookingSeats.saveAll(lines);
  // Redis is an expiry/cache aid. PostgreSQL row locks and persisted status remain authoritative.
  try{for(SeatInventory seat:locked)redis.opsForValue().set(redisKey(eventId,seat.getSeatCode()),booking.getId().toString(),holdMinutes,TimeUnit.MINUTES);}catch(RuntimeException ignored){}
  return map(booking,lines);
 }
 @Transactional public PaymentResponse pay(UUID userId,UUID bookingId,String idempotencyKey,PaymentRequest request){
  if(idempotencyKey==null||idempotencyKey.isBlank()||idempotencyKey.length()>100)throw ApiException.badRequest("A valid Idempotency-Key header is required");
  Booking b=bookings.lockOwned(bookingId,userId).orElseThrow(()->ApiException.notFound("Booking not found"));
  String outcome=request.outcome().trim().toUpperCase(Locale.ROOT);if(!outcome.equals("SUCCESS")&&!outcome.equals("FAILURE"))throw ApiException.badRequest("Payment outcome must be SUCCESS or FAILURE");
  String method=request.method().trim().toUpperCase(Locale.ROOT);if(!Set.of("CARD","UPI","NETBANKING").contains(method))throw ApiException.badRequest("Unsupported demo payment method");
  Optional<Payment> previous=payments.findByIdempotencyKey(idempotencyKey);if(previous.isPresent()){Payment p=previous.get();if(!p.getBooking().getUser().getId().equals(userId)||!p.getBooking().getId().equals(bookingId))throw ApiException.conflict("Idempotency key has already been used");PaymentStatus expected=outcome.equals("SUCCESS")?PaymentStatus.SUCCESS:PaymentStatus.FAILED;if(p.getStatus()!=expected||!p.getMethod().equals(method))throw ApiException.conflict("Idempotency key was already used with a different payment request");return paymentResponse(p,"This payment request was already processed.");}
  if(b.getStatus()!=BookingStatus.PENDING_PAYMENT)throw ApiException.conflict("This booking is not awaiting payment");
  List<BookingSeat> lines=bookingSeats.findByBookingId(b.getId());List<SeatInventory> lockedSeats=lockBookingSeats(b,lines);Instant now=Instant.now();
  if(b.getExpiresAt()==null||!b.getExpiresAt().isAfter(now)){b.expire();releaseLockedSeats(b,lockedSeats);clearRedis(lines);return new PaymentResponse("EXPIRED","The seat hold expired. Please select your seats again.",null,map(b,lines));}
  boolean success=outcome.equals("SUCCESS");if(success){b.confirm();for(SeatInventory seat:lockedSeats){if(seat.getStatus()!=SeatStatus.HELD||!b.getId().equals(seat.getActiveBookingId()))throw ApiException.conflict("Seat reservation changed. Payment was not completed.");seat.book();}seats.saveAll(lockedSeats);}else{b.failPayment();releaseLockedSeats(b,lockedSeats);}
  String providerRef="DEMO-"+UUID.randomUUID().toString().substring(0,12).toUpperCase(Locale.ROOT);Payment p=payments.save(new Payment(b,idempotencyKey,success?PaymentStatus.SUCCESS:PaymentStatus.FAILED,method,b.getTotalAmount(),providerRef));
  clearRedis(lines);return paymentResponse(p,success?"Demo payment approved. Your booking is confirmed.":"Demo payment declined. The seat hold has been released.");
 }
 @Transactional public BookingResponse releaseHold(UUID userId,UUID bookingId){Booking b=bookings.lockOwned(bookingId,userId).orElseThrow(()->ApiException.notFound("Booking not found"));if(b.getStatus()!=BookingStatus.PENDING_PAYMENT)throw ApiException.conflict("This booking no longer has an active hold");List<BookingSeat> lines=bookingSeats.findByBookingId(b.getId());b.expire();releaseSeats(lines);clearRedis(lines);return map(b,lines);}
 @Transactional public BookingResponse cancel(UUID userId,UUID bookingId){Booking b=bookings.lockOwned(bookingId,userId).orElseThrow(()->ApiException.notFound("Booking not found"));if(b.getStatus()!=BookingStatus.CONFIRMED)throw ApiException.conflict("Only confirmed bookings can be cancelled in this demo");if(!b.getEvent().getEventDate().isAfter(Instant.now()))throw ApiException.conflict("This event has already started");List<BookingSeat> lines=bookingSeats.findByBookingId(b.getId());b.cancel();releaseSeats(lines);clearRedis(lines);return map(b,lines);}
 @Transactional(readOnly=true) public List<BookingResponse> myBookings(UUID userId){return bookings.findByUserIdOrderByCreatedAtDesc(userId).stream().map(b->map(b,bookingSeats.findByBookingId(b.getId()))).toList();}
 @Transactional public void expireStaleHolds(){Instant now=Instant.now();for(Booking candidate:bookings.findByStatusAndExpiresAtBeforeOrderByExpiresAtAsc(BookingStatus.PENDING_PAYMENT,now)){Booking b=bookings.lockOwned(candidate.getId(),candidate.getUser().getId()).orElse(null);if(b==null||b.getStatus()!=BookingStatus.PENDING_PAYMENT||b.getExpiresAt()==null||b.getExpiresAt().isAfter(Instant.now()))continue;List<BookingSeat> lines=bookingSeats.findByBookingId(b.getId());List<SeatInventory> locked=lockBookingSeats(b,lines);releaseLockedSeats(b,locked);b.expire();clearRedis(lines);}}
 private List<SeatInventory> lockBookingSeats(Booking booking,List<BookingSeat> lines){List<String> codes=lines.stream().map(BookingSeat::getSeatCode).toList();return seats.lockSeats(booking.getEvent().getId(),codes);}
 private void releaseSeats(List<BookingSeat> lines){if(lines.isEmpty())return;Booking booking=lines.get(0).getBooking();List<SeatInventory> locked=lockBookingSeats(booking,lines);releaseLockedSeats(booking,locked);}
 private void releaseLockedSeats(Booking booking,List<SeatInventory> locked){for(SeatInventory seat:locked){if(booking.getId().equals(seat.getActiveBookingId())&&seat.getStatus()!=SeatStatus.AVAILABLE)seat.release();}seats.saveAll(locked);}
 private void clearRedis(List<BookingSeat> lines){try{for(BookingSeat l:lines)redis.delete(redisKey(l.getSeat().getEvent().getId(),l.getSeatCode()));}catch(RuntimeException ignored){}}
 private String redisKey(UUID eventId,String seatCode){return "seatwise:hold:"+eventId+":"+seatCode;}
 private BookingResponse map(Booking b,List<BookingSeat> lines){return new BookingResponse(b.getId(),b.getReference(),b.getStatus().name(),b.getTotalAmount(),b.getExpiresAt(),b.getCreatedAt(),b.getEvent().getId(),b.getEvent().getTitle(),b.getEvent().getVenue(),b.getEvent().getCity(),b.getEvent().getEventDate(),lines.stream().map(BookingSeat::getSeatCode).sorted().toList());}
 private PaymentResponse paymentResponse(Payment p,String message){return new PaymentResponse(p.getStatus().name(),message,p.getProviderReference(),map(p.getBooking(),bookingSeats.findByBookingId(p.getBooking().getId())));}
}
