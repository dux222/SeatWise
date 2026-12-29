package com.seatwise.domain.booking;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;
@Entity @Table(name="booking_seats", uniqueConstraints=@UniqueConstraint(name="uq_booking_seat",columnNames={"booking_id","seat_id"}))
public class BookingSeat {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="booking_id",nullable=false) private Booking booking;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="seat_id",nullable=false) private SeatInventory seat;
 @Column(name="seat_code",nullable=false,length=16) private String seatCode;
 @Column(name="unit_price",nullable=false,precision=10,scale=2) private BigDecimal unitPrice;
 protected BookingSeat(){}
 public BookingSeat(Booking booking,SeatInventory seat){this.booking=booking;this.seat=seat;this.seatCode=seat.getSeatCode();this.unitPrice=seat.getPrice();}
 public UUID getId(){return id;} public Booking getBooking(){return booking;} public SeatInventory getSeat(){return seat;} public String getSeatCode(){return seatCode;} public BigDecimal getUnitPrice(){return unitPrice;}
}
