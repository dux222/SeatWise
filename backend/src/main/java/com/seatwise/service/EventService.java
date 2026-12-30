package com.seatwise.service;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.api.error.ApiException; import com.seatwise.domain.event.*; import com.seatwise.domain.booking.*; import com.seatwise.domain.user.AppUser; import com.seatwise.repository.*;
import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal; import java.time.Instant; import java.util.*;
@Service
public class EventService {
 private final EventRepository events; private final SeatInventoryRepository seats; private final UserRepository users;
 public EventService(EventRepository events,SeatInventoryRepository seats,UserRepository users){this.events=events;this.seats=seats;this.users=users;}
 @Transactional(readOnly=true) public List<EventResponse> list(){return events.findByStatusOrderByEventDateAsc(EventStatus.PUBLISHED).stream().map(this::map).toList();}
 @Transactional(readOnly=true) public List<EventResponse> listOwned(UUID organizerId){return events.findOwnedByOrganizer(organizerId).stream().map(this::map).toList();}
 @Transactional(readOnly=true) public EventResponse get(UUID id){Event e=events.findById(id).filter(x->x.getStatus()==EventStatus.PUBLISHED).orElseThrow(()->ApiException.notFound("Event not found"));return map(e);}
 @Transactional(readOnly=true) public List<SeatResponse> seatMap(UUID eventId){events.findById(eventId).filter(e->e.getStatus()==EventStatus.PUBLISHED).orElseThrow(()->ApiException.notFound("Event not found"));return seats.findByEventIdOrderByRowLabelAscSeatNumberAsc(eventId).stream().map(s->new SeatResponse(s.getId(),s.getSeatCode(),s.getSectionName(),s.getRowLabel(),s.getSeatNumber(),s.getPrice(),s.getStatus().name())).toList();}
 @Transactional public EventResponse create(CreateEventRequest r,UUID organizerId){
  if(!r.eventDate().isAfter(Instant.now().plusSeconds(3600)))throw ApiException.badRequest("Event date must be at least one hour in the future");
  AppUser organizer=users.findById(organizerId).orElseThrow(()->ApiException.notFound("Organizer not found"));
  Event e=events.save(new Event(r.title().trim(),r.category().trim(),r.description().trim(),r.venue().trim(),r.city().trim(),r.eventDate(),r.imageUrl(),EventStatus.PUBLISHED,organizer));
  List<SeatInventory> inventory=new ArrayList<>();
  for(int i=1;i<=r.seatCount();i++){int row=(i-1)/10;int seat=((i-1)%10)+1;String rowName=String.valueOf((char)('A'+row));String tier=row<2?"PREMIUM":row<4?"STANDARD":"VALUE";BigDecimal multiplier=row<2?new BigDecimal("1.50"):row<4?BigDecimal.ONE:new BigDecimal("0.75");inventory.add(new SeatInventory(e,rowName+seat,tier,rowName,seat,r.basePrice().multiply(multiplier).setScale(2,java.math.RoundingMode.HALF_UP)));}
  seats.saveAll(inventory);return map(e);
 }
 @Transactional public EventResponse updateOwned(UUID eventId,UpdateEventRequest request,UUID organizerId){
  Event e=events.findById(eventId).orElseThrow(()->ApiException.notFound("Event not found"));
  if(!e.getOrganizer().getId().equals(organizerId))throw ApiException.forbidden("You can only edit your own events.");
  if(e.getStatus()==EventStatus.CANCELLED)throw ApiException.conflict("A removed event cannot be edited.");
  if(!request.eventDate().isAfter(Instant.now().plusSeconds(3600)))throw ApiException.badRequest("Event date must be at least one hour in the future");
  e.updateDetails(request.title().trim(),request.category().trim(),request.description().trim(),request.venue().trim(),request.city().trim(),request.eventDate(),request.imageUrl());
  return map(e);
 }
 @Transactional(readOnly=true) private EventResponse map(Event e){BigDecimal price=seats.findByEventIdOrderBySeatCodeAsc(e.getId()).stream().map(SeatInventory::getPrice).min(BigDecimal::compareTo).orElse(BigDecimal.ZERO);long available=seats.countByEventIdAndStatus(e.getId(),SeatStatus.AVAILABLE);return new EventResponse(e.getId(),e.getTitle(),e.getCategory(),e.getDescription(),e.getVenue(),e.getCity(),e.getEventDate(),e.getImageUrl(),price,available,e.getOrganizer().getFullName(),e.getStatus().name());}
}
