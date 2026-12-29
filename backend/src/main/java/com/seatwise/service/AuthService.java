package com.seatwise.service;
import com.seatwise.api.dto.ApiDtos.*; import com.seatwise.api.error.ApiException; import com.seatwise.domain.user.*; import com.seatwise.repository.UserRepository; import com.seatwise.security.TokenService;
import org.springframework.http.HttpStatus; import org.springframework.security.crypto.password.PasswordEncoder; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service
public class AuthService {
 private final UserRepository users; private final PasswordEncoder encoder; private final TokenService tokens;
 public AuthService(UserRepository users,PasswordEncoder encoder,TokenService tokens){this.users=users;this.encoder=encoder;this.tokens=tokens;}
 @Transactional public AuthResponse register(RegisterRequest r){String email=r.email().trim().toLowerCase();if(users.existsByEmailIgnoreCase(email))throw ApiException.conflict("An account with this email already exists");AppUser u=users.save(new AppUser(r.firstName().trim(),r.lastName().trim(),email,encoder.encode(r.password()),UserRole.CUSTOMER));return response(u);}
 @Transactional(readOnly=true) public AuthResponse login(LoginRequest r){AppUser u=users.findByEmailIgnoreCase(r.email().trim()).orElseThrow(()->ApiException.unauthorized("Email or password is incorrect"));if(!encoder.matches(r.password(),u.getPasswordHash()))throw ApiException.unauthorized("Email or password is incorrect");return response(u);}
 private AuthResponse response(AppUser u){return new AuthResponse(tokens.create(u),new UserProfile(u.getId(),u.getFirstName(),u.getLastName(),u.getEmail(),u.getRole().name()));}
}
