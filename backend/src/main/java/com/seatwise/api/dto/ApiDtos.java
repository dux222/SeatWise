package com.seatwise.api.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ApiDtos {
 private ApiDtos() {}
 public record RegisterRequest(@NotBlank @Size(max=80) String firstName,@NotBlank @Size(max=80) String lastName,@NotBlank @Email String email,@NotBlank @Size(min=8,max=72) String password) {}
 public record LoginRequest(@NotBlank @Email String email,@NotBlank String password) {}
 public record UserProfile(UUID id,String firstName,String lastName,String email,String role) {}
 public record AuthResponse(String token,UserProfile user) {}
 public record EventResponse(UUID id,String title,String category,String description,String venue,String city,Instant eventDate,String imageUrl,BigDecimal priceFrom,long availableSeats,String organizerName,String status) {}
 public record SeatResponse(UUID id,String seatCode,String sectionName,String rowLabel,int seatNumber,BigDecimal price,String status) {}
 public record HoldRequest(@NotEmpty @Size(max=8) List<@NotBlank String> seatCodes) {}
 public record BookingResponse(UUID id,String reference,String status,BigDecimal totalAmount,Instant expiresAt,Instant createdAt,UUID eventId,String eventTitle,String venue,String city,Instant eventDate,List<String> seatCodes) {}
 public record PaymentRequest(@NotBlank String outcome,@NotBlank String method) {}
 public record PaymentResponse(String status,String message,String providerReference,BookingResponse booking) {}
 public record CreateEventRequest(@NotBlank @Size(max=180) String title,@NotBlank String category,@NotBlank @Size(max=3000) String description,@NotBlank String venue,@NotBlank String city,@NotNull Instant eventDate,String imageUrl,@Min(10) @Max(260) int seatCount,@NotNull @DecimalMin("100.00") BigDecimal basePrice) {}
 public record UpdateEventRequest(@NotBlank @Size(max=180) String title,@NotBlank String category,@NotBlank @Size(max=3000) String description,@NotBlank String venue,@NotBlank String city,@NotNull Instant eventDate,String imageUrl) {}
 public record OrganizerApplicationRequest(@NotBlank @Size(max=180) String organizationName,@NotBlank @Size(max=2000) String description) {}
 public record OrganizerApplicationResponse(UUID id,UUID applicantId,String applicantName,String applicantEmail,String organizationName,String description,String status,Instant submittedAt,Instant reviewedAt,String reviewNote) {}
 public record OrganizerApplicationDecision(@NotBlank String decision,@Size(max=1000) String note) {}
 public record ManagedEventResponse(UUID id,String title,String category,String city,Instant eventDate,String status,String organizerName,String organizerEmail,String moderationNote,Instant createdAt) {}
 public record EventModerationRequest(@NotBlank String action,@NotBlank @Size(max=1000) String reason) {}
 public record AuditLogResponse(UUID id,String actorName,String action,String targetType,UUID targetId,String reason,Instant createdAt) {}
 public record AdminSummary(long publishedEvents,long confirmedBookings,long pendingBookings,BigDecimal grossRevenue,long availableSeats,long heldSeats,long bookedSeats) {}
 public record MessageResponse(String message) {}
}
