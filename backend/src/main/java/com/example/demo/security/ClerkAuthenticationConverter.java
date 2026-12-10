package com.example.demo.security;

import com.example.demo.service.ClerkUserService;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ClerkAuthenticationConverter implements Converter<Jwt, AbstractAuthenticationToken> {
    private final ClerkUserService clerkUserService;

    public ClerkAuthenticationConverter(ClerkUserService clerkUserService) {
        this.clerkUserService = clerkUserService;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        UserDetailsImpl user = clerkUserService.resolvePrincipal(jwt);
        return new UsernamePasswordAuthenticationToken(user, jwt, List.of(new SimpleGrantedAuthority(user.getAuthorities().iterator().next().getAuthority())));
    }
}
