package com.seatwise.api.health;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/health")
public class HealthController { @GetMapping public HealthResponse health(){return new HealthResponse("seatwise-api","UP","SeatWise API is running");} }
