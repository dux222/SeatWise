package com.seatwise.config;
import com.seatwise.domain.user.*; import com.seatwise.domain.event.*; import com.seatwise.domain.booking.*; import com.seatwise.repository.*;
import org.springframework.boot.CommandLineRunner; import org.springframework.context.annotation.Bean; import org.springframework.context.annotation.Configuration; import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import java.math.BigDecimal; import java.time.Instant; import java.time.temporal.ChronoUnit; import java.util.*;
@Configuration
@ConditionalOnProperty(prefix="app.demo-data",name="enabled",havingValue="true")
public class DemoDataInitializer {
 @Bean CommandLineRunner seedDemoData(UserRepository users,EventRepository events,SeatInventoryRepository seats,PasswordEncoder encoder){return args->{
  AppUser admin=users.findByEmailIgnoreCase("admin@seatwise.dev").orElseGet(()->users.save(new AppUser("SeatWise","Admin","admin@seatwise.dev",encoder.encode("SeatWiseAdmin@2026"),UserRole.ADMIN)));
  AppUser organizer=users.findByEmailIgnoreCase("organizer@seatwise.dev").orElseGet(()->users.save(new AppUser("Demo","Organizer","organizer@seatwise.dev",encoder.encode("SeatWiseDemo@2026"),UserRole.ORGANIZER)));
  users.findByEmailIgnoreCase("demo@seatwise.dev").orElseGet(()->users.save(new AppUser("Demo","Customer","demo@seatwise.dev",encoder.encode("SeatWiseDemo@2026"),UserRole.CUSTOMER)));
  if(events.count()==0){Instant now=Instant.now();
   seedEvent(events,seats,organizer,"Afterglow Sessions","Music","An immersive live-music night featuring a carefully curated line-up, expansive sound and a late-night atmosphere.","The Demo Arena","Bengaluru",now.plus(35,ChronoUnit.DAYS),new BigDecimal("799"),"https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=1200");
   seedEvent(events,seats,organizer,"The Laugh Track","Comedy","A showcase of sharp stand-up, clever storytelling and fast-paced comedy from emerging performers.","Studio One","Bengaluru",now.plus(48,ChronoUnit.DAYS),new BigDecimal("499"),"https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=1200");
   seedEvent(events,seats,organizer,"Tomorrow, Designed","Conference","A day of ideas and conversations on technology, product design and the systems shaping what comes next.","The Forum Hall","Hyderabad",now.plus(62,ChronoUnit.DAYS),new BigDecimal("1299"),"https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200");
   seedEvent(events,seats,organizer,"A Room of Stories","Theatre","A contemporary stage production about unexpected connections, new beginnings and second chances.","Blackbox Theatre","Chennai",now.plus(76,ChronoUnit.DAYS),new BigDecimal("650"),"https://images.unsplash.com/photo-1503095396549-807759245b35?w=1200");
  }
 };}
 private void seedEvent(EventRepository events,SeatInventoryRepository seats,AppUser organizer,String title,String category,String description,String venue,String city,Instant date,BigDecimal base,String image){
  Event e=events.save(new Event(title,category,description,venue,city,date,image,EventStatus.PUBLISHED,organizer));List<SeatInventory> inventory=new ArrayList<>();
  for(int i=1;i<=60;i++){int row=(i-1)/10;int num=(i-1)%10+1;String rowName=String.valueOf((char)('A'+row));BigDecimal multiplier=row<2?new BigDecimal("1.50"):row<4?BigDecimal.ONE:new BigDecimal("0.75");String section=row<2?"PREMIUM":row<4?"STANDARD":"VALUE";inventory.add(new SeatInventory(e,rowName+num,section,rowName,num,base.multiply(multiplier).setScale(2,java.math.RoundingMode.HALF_UP)));}
  seats.saveAll(inventory);
 }
}
