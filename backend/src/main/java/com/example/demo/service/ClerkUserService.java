package com.example.demo.service;

import com.example.demo.entity.User;
import com.example.demo.repository.UserRepository;
import com.example.demo.security.UserDetailsImpl;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class ClerkUserService {
    private final UserRepository userRepository;

    public ClerkUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public UserDetailsImpl resolvePrincipal(Jwt jwt) {
        String clerkId = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        Object verified = jwt.getClaims().get("email_verified");
        boolean emailVerified = Boolean.TRUE.equals(verified) || "true".equalsIgnoreCase(String.valueOf(verified));
        if (clerkId == null || email == null || email.isBlank() || !emailVerified) {
            throw new BadCredentialsException("A verified Clerk email is required.");
        }

        final String verifiedEmail = email.trim().toLowerCase();
        User user = userRepository.findByClerkUserId(clerkId).orElseGet(() -> {
            User byEmail = userRepository.findByEmail(verifiedEmail).orElse(null);
            if (byEmail != null && byEmail.getClerkUserId() != null && !byEmail.getClerkUserId().equals(clerkId)) {
                throw new BadCredentialsException("This account is linked to another identity.");
            }
            if (byEmail == null) {
                byEmail = new User();
                byEmail.setEmail(verifiedEmail);
                byEmail.setFullName(jwt.getClaimAsString("name") == null ? verifiedEmail : jwt.getClaimAsString("name"));
                byEmail.setPasswordHash(UUID.randomUUID().toString());
                byEmail.setRole("user");
            }
            byEmail.setClerkUserId(clerkId);
            byEmail.setEmailVerified(true);
            return userRepository.save(byEmail);
        });

        if (!user.getEmail().equalsIgnoreCase(verifiedEmail)) {
            throw new BadCredentialsException("The Clerk email does not match the linked account.");
        }
        return UserDetailsImpl.build(user);
    }
}
