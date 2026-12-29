package com.seatwise.security;
import io.jsonwebtoken.Claims; import jakarta.servlet.*; import jakarta.servlet.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken; import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component; import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException; import java.util.UUID;
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
 private final TokenService tokenService;
 public JwtAuthenticationFilter(TokenService tokenService){this.tokenService=tokenService;}
 @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException {
  String header=request.getHeader("Authorization");
  if(header!=null && header.startsWith("Bearer ") && SecurityContextHolder.getContext().getAuthentication()==null){
   try{Claims claims=tokenService.parse(header.substring(7));SeatWisePrincipal principal=new SeatWisePrincipal(UUID.fromString(claims.get("uid",String.class)),claims.getSubject(),com.seatwise.domain.user.UserRole.valueOf(claims.get("role",String.class)));
    var auth=new UsernamePasswordAuthenticationToken(principal,null,principal.getAuthorities());SecurityContextHolder.getContext().setAuthentication(auth);
   }catch(RuntimeException ignored){SecurityContextHolder.clearContext();}
  }
  chain.doFilter(request,response);
 }
}
