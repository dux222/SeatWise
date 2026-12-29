package com.seatwise.security;
import com.seatwise.domain.user.UserRole;
import org.springframework.security.core.GrantedAuthority; import org.springframework.security.core.authority.SimpleGrantedAuthority; import org.springframework.security.core.userdetails.UserDetails;
import java.util.*;
public class SeatWisePrincipal implements UserDetails {
 private final UUID id; private final String email; private final UserRole role;
 public SeatWisePrincipal(UUID id,String email,UserRole role){this.id=id;this.email=email;this.role=role;}
 public UUID getId(){return id;} public UserRole getRole(){return role;}
 @Override public Collection<? extends GrantedAuthority> getAuthorities(){return List.of(new SimpleGrantedAuthority("ROLE_"+role.name()));}
 @Override public String getPassword(){return "";} @Override public String getUsername(){return email;}
 @Override public boolean isAccountNonExpired(){return true;} @Override public boolean isAccountNonLocked(){return true;} @Override public boolean isCredentialsNonExpired(){return true;} @Override public boolean isEnabled(){return true;}
}
