package com.example.demo.controller;

import com.example.demo.dto.MessageResponse;
import com.example.demo.entity.User;
import com.example.demo.repository.UserRepository;
import com.example.demo.security.UserDetailsImpl;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository userRepository;

    public AuthController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    public ResponseEntity<?> getMe(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof UserDetailsImpl principal)) {
            return ResponseEntity.status(401).body(new MessageResponse("Unauthorized"));
        }
        return userRepository.findById(principal.getId())
                .<ResponseEntity<?>>map(user -> ResponseEntity.ok(Map.of(
                        "id", user.getId(), "email", user.getEmail(), "full_name", user.getFullName(),
                        "role", user.getRole(), "email_verified", user.isEmailVerified())))
                .orElseGet(() -> ResponseEntity.status(404).body(new MessageResponse("User not found")));
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@Valid @RequestBody ProfileUpdateRequest request, Authentication authentication) {
        UserDetailsImpl principal = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findById(principal.getId()).orElse(null);
        if (user == null) return ResponseEntity.badRequest().body(new MessageResponse("User not found"));
        if (request.getFullName() == null || request.getFullName().isBlank()) {
            return ResponseEntity.badRequest().body(new MessageResponse("Full name is required"));
        }
        user.setFullName(request.getFullName().trim());
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("message", "Profile updated successfully", "full_name", user.getFullName()));
    }

    @GetMapping("/make-admin")
    @PreAuthorize("hasAuthority('admin')")
    public ResponseEntity<?> makeAdmin(@RequestParam String email) {
        User user = userRepository.findByEmail(email.trim().toLowerCase()).orElse(null);
        if (user == null) return ResponseEntity.badRequest().body(new MessageResponse("User not found"));
        user.setRole("admin");
        userRepository.save(user);
        return ResponseEntity.ok(new MessageResponse("User " + email + " is now an admin!"));
    }

    @Data
    public static class ProfileUpdateRequest {
        @NotBlank
        @Size(max = 120)
        private String fullName;
    }
}
