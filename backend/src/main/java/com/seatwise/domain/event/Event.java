package com.seatwise.domain.event;

import com.seatwise.domain.user.AppUser;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "events")
public class Event {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(nullable = false, length = 180) private String title;
    @Column(nullable = false, length = 40) private String category;
    @Column(nullable = false, columnDefinition = "text") private String description;
    @Column(nullable = false, length = 180) private String venue;
    @Column(nullable = false, length = 100) private String city;
    @Column(name = "event_date", nullable = false) private Instant eventDate;
    @Column(name = "image_url", length = 600) private String imageUrl;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 24) private EventStatus status = EventStatus.PUBLISHED;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "organizer_id", nullable = false) private AppUser organizer;
    @Column(name = "moderation_note", length = 1000) private String moderationNote;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    protected Event() {}
    public Event(String title, String category, String description, String venue, String city, Instant eventDate, String imageUrl, EventStatus status, AppUser organizer) {
        this.title=title; this.category=category; this.description=description; this.venue=venue; this.city=city;
        this.eventDate=eventDate; this.imageUrl=imageUrl; this.status=status; this.organizer=organizer;
    }
    public UUID getId(){return id;} public String getTitle(){return title;} public String getCategory(){return category;}
    public String getDescription(){return description;} public String getVenue(){return venue;} public String getCity(){return city;}
    public Instant getEventDate(){return eventDate;} public String getImageUrl(){return imageUrl;} public EventStatus getStatus(){return status;}
    public AppUser getOrganizer(){return organizer;} public Instant getCreatedAt(){return createdAt;} public String getModerationNote(){return moderationNote;}
    public void update(String title,String category,String description,String venue,String city,Instant date,String imageUrl,EventStatus status){
        this.title=title;this.category=category;this.description=description;this.venue=venue;this.city=city;this.eventDate=date;this.imageUrl=imageUrl;this.status=status;
    }
    public void updateDetails(String title,String category,String description,String venue,String city,Instant date,String imageUrl){
        this.title=title;this.category=category;this.description=description;this.venue=venue;this.city=city;this.eventDate=date;this.imageUrl=imageUrl;
    }
    public void moderate(EventStatus status,String note){this.status=status;this.moderationNote=note;}
}
