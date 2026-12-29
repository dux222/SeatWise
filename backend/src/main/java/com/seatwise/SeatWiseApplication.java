package com.seatwise;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SeatWiseApplication {
    public static void main(String[] args) {
        SpringApplication.run(SeatWiseApplication.class, args);
    }
}
