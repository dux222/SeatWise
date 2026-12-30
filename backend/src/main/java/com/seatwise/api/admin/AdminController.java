
package com.seatwise.api.admin;

import com.seatwise.api.dto.ApiDtos.*;
import com.seatwise.security.SeatWisePrincipal;
import com.seatwise.service.AdminService;
import com.seatwise.service.EventService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final EventService events;
    private final AdminService admin;

    public AdminController(EventService events, AdminService admin) {
        this.events = events;
        this.admin = admin;
    }

    @GetMapping("/summary")
    public AdminSummary summary() {
        return admin.summary();
    }

    @PostMapping("/events")
    public EventResponse create(
            @Valid @RequestBody CreateEventRequest request,
            @AuthenticationPrincipal SeatWisePrincipal user) {
        return events.create(request, user.getId());
    }

    @GetMapping("/events/mine")
    public java.util.List<EventResponse> myEvents(
            @AuthenticationPrincipal SeatWisePrincipal user) {
        return events.listByOrganizer(user.getId());
    }

    @PutMapping("/events/{eventId}")
    public EventResponse update(
            @PathVariable UUID eventId,
            @Valid @RequestBody UpdateEventRequest request,
            @AuthenticationPrincipal SeatWisePrincipal user) {

        boolean isAdmin = user.getRole().name().equals("ADMIN");

        return events.update(eventId, request, user.getId(), isAdmin);
    }
}
