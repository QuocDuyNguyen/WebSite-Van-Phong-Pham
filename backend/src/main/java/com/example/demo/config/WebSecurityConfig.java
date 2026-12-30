package com.example.demo.config;

import com.example.demo.security.ClerkAuthenticationConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
public class WebSecurityConfig {
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, ClerkAuthenticationConverter clerkAuthenticationConverter) throws Exception {
        http.csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configure(http))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> 
                auth.requestMatchers("/api/auth/login", "/api/auth/register", "/api/auth/forgot-password", "/api/auth/reset-password", "/api/auth/verify-email/**").denyAll()
                    .requestMatchers("/api/auth/**").authenticated()
                    .requestMatchers("/api/products/**").permitAll()
                    .requestMatchers(HttpMethod.GET, "/api/reviews/product/**").permitAll()
                    .requestMatchers("/api/categories/**").permitAll()
                    .requestMatchers("/api/chat/**").permitAll()
                    .requestMatchers("/api/payment/momo/**").denyAll()
                    .requestMatchers(HttpMethod.POST, "/api/payment/events").permitAll()
                    .requestMatchers(HttpMethod.POST, "/api/payment/sepay/ipn").permitAll()
                    .requestMatchers(HttpMethod.GET, "/uploads/**").permitAll()
                    .requestMatchers("/error").permitAll()
                    .requestMatchers("/api/admin/**").hasAnyAuthority("admin", "manager")
                    .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                    .anyRequest().authenticated())
            .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(clerkAuthenticationConverter)));

        return http.build();
    }
}
