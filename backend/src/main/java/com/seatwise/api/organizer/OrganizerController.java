package com.seatwise.api.organizer;

import com.seatwise.api.dto.ApiDtos.*;
import com.seatwise.security.SeatWisePrincipal;
import com.seatwise.service.AdminService;
import com.seatwise.service.EventService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizer")
public class OrganizerController {
    private final AdminService metrics;
    private final EventService events;

    public OrganizerController(AdminService metrics, EventService events) {
        this.metrics = metrics;
        this.events = events;
    }

    @GetMapping("/summary")
    public AdminSummary summary(@AuthenticationPrincipal SeatWisePrincipal user) {
        return metrics.organizerSummary(user.getId());
    }

    @PostMapping("/events")
    public EventResponse create(@Valid @RequestBody CreateEventRequest request,
                                @AuthenticationPrincipal SeatWisePrincipal user) {
        return events.create(request, user.getId());
    }

    @GetMapping("/events")
    public List<EventResponse> myEvents(@AuthenticationPrincipal SeatWisePrincipal user) {
        return events.listOwned(user.getId());
    }

    @PutMapping("/events/{eventId}")
    public EventResponse update(@PathVariable UUID eventId, @Valid @RequestBody UpdateEventRequest request,
                                @AuthenticationPrincipal SeatWisePrincipal user) {
        return events.updateOwned(eventId, request, user.getId());
    }
}
