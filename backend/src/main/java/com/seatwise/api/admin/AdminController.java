package com.seatwise.api.admin;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.security.SeatWisePrincipal; import com.seatwise.service.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;
@RestController @RequestMapping("/api/v1/admin")
public class AdminController {
 private final AdminService admin;
 private final PlatformGovernanceService governance;
 public AdminController(AdminService admin,PlatformGovernanceService governance){this.admin=admin;this.governance=governance;}
 @GetMapping("/summary") public AdminSummary summary(){return admin.summary();}
 @GetMapping("/applications") public List<OrganizerApplicationResponse> applications(){return governance.pendingApplications();}
 @PostMapping("/applications/{id}/decision") public OrganizerApplicationResponse decide(@PathVariable UUID id,@Valid @RequestBody OrganizerApplicationDecision request,@AuthenticationPrincipal SeatWisePrincipal user){return governance.decideApplication(id,user.getId(),request);}
 @GetMapping("/events") public List<ManagedEventResponse> events(){return governance.managedEvents();}
 @PostMapping("/events/{id}/moderation") public ManagedEventResponse moderate(@PathVariable UUID id,@Valid @RequestBody EventModerationRequest request,@AuthenticationPrincipal SeatWisePrincipal user){return governance.moderateEvent(id,user.getId(),request);}
 @GetMapping("/audit") public List<AuditLogResponse> audit(){return governance.recentAudit();}
}
