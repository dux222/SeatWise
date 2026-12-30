package com.seatwise.api.organizerapplication;

import com.seatwise.api.dto.ApiDtos.OrganizerApplicationRequest;
import com.seatwise.api.dto.ApiDtos.OrganizerApplicationResponse;
import com.seatwise.security.SeatWisePrincipal;
import com.seatwise.service.PlatformGovernanceService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/organizer-applications")
public class OrganizerApplicationController {
    private final PlatformGovernanceService governance;

    public OrganizerApplicationController(PlatformGovernanceService governance) {
        this.governance = governance;
    }

    @GetMapping("/mine")
    public OrganizerApplicationResponse mine(@AuthenticationPrincipal SeatWisePrincipal user) {
        return governance.myApplication(user.getId());
    }

    @PostMapping
    public OrganizerApplicationResponse apply(@Valid @RequestBody OrganizerApplicationRequest request,
                                              @AuthenticationPrincipal SeatWisePrincipal user) {
        return governance.apply(user.getId(), request);
    }
}
