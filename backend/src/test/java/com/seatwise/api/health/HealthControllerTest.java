package com.seatwise.api.health;
import org.junit.jupiter.api.Test; import static org.assertj.core.api.Assertions.assertThat;
class HealthControllerTest {
 @Test void healthResponseHasExpectedIdentity(){HealthResponse r=new HealthResponse("seatwise-api","UP","SeatWise API is running");assertThat(r.application()).isEqualTo("seatwise-api");assertThat(r.status()).isEqualTo("UP");}
}
