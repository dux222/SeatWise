package com.seatwise.domain.booking;

import com.seatwise.domain.event.Event;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name="seat_inventory", uniqueConstraints=@UniqueConstraint(name="uq_event_seat_code", columnNames={"event_id","seat_code"}))
public class SeatInventory {
    @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="event_id", nullable=false) private Event event;
    @Column(name="seat_code", nullable=false, length=16) private String seatCode;
    @Column(name="section_name", nullable=false, length=40) private String sectionName;
    @Column(name="row_label", nullable=false, length=8) private String rowLabel;
    @Column(name="seat_number", nullable=false) private int seatNumber;
    @Column(nullable=false, precision=10, scale=2) private BigDecimal price;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=16) private SeatStatus status=SeatStatus.AVAILABLE;
    @Column(name="held_by_user_id") private UUID heldByUserId;
    @Column(name="hold_expires_at") private Instant holdExpiresAt;
    @Column(name="active_booking_id") private UUID activeBookingId;

    protected SeatInventory() {}
    public SeatInventory(Event event,String seatCode,String sectionName,String rowLabel,int seatNumber,BigDecimal price){
        this.event=event;this.seatCode=seatCode;this.sectionName=sectionName;this.rowLabel=rowLabel;this.seatNumber=seatNumber;this.price=price;
    }
    public UUID getId(){return id;} public Event getEvent(){return event;} public String getSeatCode(){return seatCode;}
    public String getSectionName(){return sectionName;} public String getRowLabel(){return rowLabel;} public int getSeatNumber(){return seatNumber;}
    public BigDecimal getPrice(){return price;} public SeatStatus getStatus(){return status;} public UUID getHeldByUserId(){return heldByUserId;}
    public Instant getHoldExpiresAt(){return holdExpiresAt;} public UUID getActiveBookingId(){return activeBookingId;}
    public void hold(UUID userId,UUID bookingId,Instant expiry){this.status=SeatStatus.HELD;this.heldByUserId=userId;this.activeBookingId=bookingId;this.holdExpiresAt=expiry;}
    public void book(){this.status=SeatStatus.BOOKED;this.heldByUserId=null;this.holdExpiresAt=null;}
    public void release(){this.status=SeatStatus.AVAILABLE;this.heldByUserId=null;this.holdExpiresAt=null;this.activeBookingId=null;}
}
