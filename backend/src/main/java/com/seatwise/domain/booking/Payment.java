package com.seatwise.domain.booking;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
@Entity @Table(name="payments")
public class Payment {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="booking_id",nullable=false) private Booking booking;
 @Column(name="idempotency_key",nullable=false,unique=true,length=100) private String idempotencyKey;
 @Enumerated(EnumType.STRING) @Column(nullable=false,length=16) private PaymentStatus status;
 @Column(nullable=false,length=24) private String method;
 @Column(nullable=false,precision=12,scale=2) private BigDecimal amount;
 @Column(name="provider_reference",nullable=false,length=80) private String providerReference;
 @Column(name="processed_at",nullable=false) private Instant processedAt=Instant.now();
 protected Payment(){}
 public Payment(Booking booking,String key,PaymentStatus status,String method,BigDecimal amount,String providerReference){this.booking=booking;this.idempotencyKey=key;this.status=status;this.method=method;this.amount=amount;this.providerReference=providerReference;}
 public UUID getId(){return id;} public Booking getBooking(){return booking;} public String getIdempotencyKey(){return idempotencyKey;} public PaymentStatus getStatus(){return status;} public String getMethod(){return method;} public BigDecimal getAmount(){return amount;} public String getProviderReference(){return providerReference;} public Instant getProcessedAt(){return processedAt;}
}
