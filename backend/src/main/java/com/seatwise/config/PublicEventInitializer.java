package com.seatwise.config;

import com.seatwise.domain.booking.SeatInventory;
import com.seatwise.domain.event.Event;
import com.seatwise.domain.event.EventStatus;
import com.seatwise.domain.user.AppUser;
import com.seatwise.domain.user.UserRole;
import com.seatwise.repository.EventRepository;
import com.seatwise.repository.SeatInventoryRepository;
import com.seatwise.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@ConditionalOnProperty(prefix = "app.public-events", name = "enabled", havingValue = "true")
public class PublicEventInitializer {
    @Bean
    CommandLineRunner seedPublicEvents(
            UserRepository users,
            EventRepository events,
            SeatInventoryRepository seats,
            PasswordEncoder encoder) {
        return args -> {
            if (events.count() > 0) {
                return;
            }

            AppUser organizer = users.findByEmailIgnoreCase("public-events@seatwise.dev")
                    .orElseGet(() -> users.save(new AppUser(
                            "SeatWise", "Showcase", "public-events@seatwise.dev",
                            encoder.encode(UUID.randomUUID().toString()), UserRole.ORGANIZER)));

            Instant now = Instant.now();
            seedEvent(events, seats, organizer, "Afterglow Sessions", "Music",
                    "An immersive live-music night featuring a carefully curated line-up, expansive sound and a late-night atmosphere.",
                    "The Demo Arena", "Bengaluru", now.plus(35, ChronoUnit.DAYS),
                    new BigDecimal("799"),
                    "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=1200");
            seedEvent(events, seats, organizer, "The Laugh Track", "Comedy",
                    "A showcase of sharp stand-up, clever storytelling and fast-paced comedy from emerging performers.",
                    "Studio One", "Bengaluru", now.plus(48, ChronoUnit.DAYS),
                    new BigDecimal("499"),
                    "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=1200");
            seedEvent(events, seats, organizer, "Tomorrow, Designed", "Conference",
                    "A day of ideas and conversations on technology, product design and the systems shaping what comes next.",
                    "The Forum Hall", "Hyderabad", now.plus(62, ChronoUnit.DAYS),
                    new BigDecimal("1299"),
                    "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200");
            seedEvent(events, seats, organizer, "A Room of Stories", "Theatre",
                    "A contemporary stage production about unexpected connections, new beginnings and second chances.",
                    "Blackbox Theatre", "Chennai", now.plus(76, ChronoUnit.DAYS),
                    new BigDecimal("650"),
                    "https://images.unsplash.com/photo-1503095396549-807759245b35?w=1200");
        };
    }

    private void seedEvent(
            EventRepository events,
            SeatInventoryRepository seats,
            AppUser organizer,
            String title,
            String category,
            String description,
            String venue,
            String city,
            Instant date,
            BigDecimal basePrice,
            String imageUrl) {
        Event event = events.save(new Event(
                title, category, description, venue, city, date, imageUrl,
                EventStatus.PUBLISHED, organizer));
        List<SeatInventory> inventory = new ArrayList<>();
        for (int i = 1; i <= 60; i++) {
            int row = (i - 1) / 10;
            int seatNumber = (i - 1) % 10 + 1;
            String rowLabel = String.valueOf((char) ('A' + row));
            BigDecimal multiplier = row < 2
                    ? new BigDecimal("1.50")
                    : row < 4 ? BigDecimal.ONE : new BigDecimal("0.75");
            String section = row < 2 ? "PREMIUM" : row < 4 ? "STANDARD" : "VALUE";
            BigDecimal price = basePrice.multiply(multiplier).setScale(2, RoundingMode.HALF_UP);
            inventory.add(new SeatInventory(
                    event, rowLabel + seatNumber, section, rowLabel, seatNumber, price));
        }
        seats.saveAll(inventory);
    }
}
