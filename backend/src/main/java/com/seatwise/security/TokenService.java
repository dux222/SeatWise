package com.seatwise.security;
import com.seatwise.domain.user.*; import io.jsonwebtoken.*; import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value; import org.springframework.stereotype.Component;
import javax.crypto.SecretKey; import java.nio.charset.StandardCharsets; import java.time.Instant; import java.util.Date;
@Component
public class TokenService {
 private final SecretKey key; private final long expirationMinutes;
 public TokenService(@Value("${app.jwt.secret}") String secret,@Value("${app.jwt.expiration-minutes:720}") long expirationMinutes){
  if(secret.getBytes(StandardCharsets.UTF_8).length<32) throw new IllegalStateException("JWT_SECRET must contain at least 32 bytes");
  this.key=Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));this.expirationMinutes=expirationMinutes;
 }
 public String create(AppUser user){Instant now=Instant.now();return Jwts.builder().subject(user.getEmail()).claim("uid",user.getId().toString()).claim("role",user.getRole().name()).issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(expirationMinutes*60))).signWith(key).compact();}
 public Claims parse(String token){return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();}
}
