package com.seatwise.api.admin;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.security.SeatWisePrincipal; import com.seatwise.service.*; import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal; import org.springframework.web.bind.annotation.*; import java.util.UUID;
@RestController @RequestMapping("/api/v1/admin")
public class AdminController {
 private final EventService events; private final AdminService admin;
 public AdminController(EventService events,AdminService admin){this.events=events;this.admin=admin;}
 @GetMapping("/summary") public AdminSummary summary(){return admin.summary();}
 @PostMapping("/events") public EventResponse create(@Valid @RequestBody CreateEventRequest request,@AuthenticationPrincipal SeatWisePrincipal user){return events.create(request,user.getId());}
}
