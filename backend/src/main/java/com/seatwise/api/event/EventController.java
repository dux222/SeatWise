package com.seatwise.api.event;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.service.EventService;
import org.springframework.web.bind.annotation.*; import java.util.*;
@RestController @RequestMapping("/api/v1/events")
public class EventController {
 private final EventService events; public EventController(EventService events){this.events=events;}
 @GetMapping public List<EventResponse> list(){return events.list();}
 @GetMapping("/{id}") public EventResponse get(@PathVariable UUID id){return events.get(id);}
 @GetMapping("/{id}/seats") public List<SeatResponse> seats(@PathVariable UUID id){return events.seatMap(id);}
}
