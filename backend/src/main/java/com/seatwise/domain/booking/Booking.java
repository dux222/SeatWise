package com.seatwise.domain.booking;

import com.seatwise.domain.event.Event;
import com.seatwise.domain.user.AppUser;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name="bookings")
public class Booking {
    @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
    @Column(nullable=false, unique=true, length=32) private String reference;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="user_id", nullable=false) private AppUser user;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="event_id", nullable=false) private Event event;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=24) private BookingStatus status;
    @Column(name="total_amount", nullable=false, precision=12, scale=2) private BigDecimal totalAmount;
    @Column(name="expires_at") private Instant expiresAt;
    @Column(name="created_at", nullable=false) private Instant createdAt=Instant.now();
    @Column(name="updated_at", nullable=false) private Instant updatedAt=Instant.now();
    protected Booking() {}
    public Booking(String reference,AppUser user,Event event,BigDecimal totalAmount,Instant expiresAt){
        this.reference=reference;this.user=user;this.event=event;this.totalAmount=totalAmount;this.expiresAt=expiresAt;this.status=BookingStatus.PENDING_PAYMENT;
    }
    public UUID getId(){return id;} public String getReference(){return reference;} public AppUser getUser(){return user;} public Event getEvent(){return event;}
    public BookingStatus getStatus(){return status;} public BigDecimal getTotalAmount(){return totalAmount;} public Instant getExpiresAt(){return expiresAt;} public Instant getCreatedAt(){return createdAt;}
    public void confirm(){this.status=BookingStatus.CONFIRMED;this.expiresAt=null;this.updatedAt=Instant.now();}
    public void failPayment(){this.status=BookingStatus.PAYMENT_FAILED;this.expiresAt=null;this.updatedAt=Instant.now();}
    public void expire(){this.status=BookingStatus.EXPIRED;this.expiresAt=null;this.updatedAt=Instant.now();}
    public void cancel(){this.status=BookingStatus.CANCELLED;this.expiresAt=null;this.updatedAt=Instant.now();}
}
