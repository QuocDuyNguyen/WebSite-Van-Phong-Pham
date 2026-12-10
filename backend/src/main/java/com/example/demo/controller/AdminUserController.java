package com.example.demo.controller;

import com.example.demo.entity.User;
import com.example.demo.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasAuthority('admin')")
public class AdminUserController {
    private static final List<String> ALLOWED_ROLES = List.of("user", "manager", "admin");
    private final UserRepository userRepository;

    public AdminUserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public List<UserSummary> listUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(user -> new UserSummary(user.getId(), user.getFullName(), user.getEmail(), user.getRole(), user.getCreatedAt()))
            .toList();
    }

    @PatchMapping("/{id}/role")
    @Transactional
    public UserSummary updateRole(@PathVariable Long id, @RequestBody RoleUpdate request) {
        if (request == null || request.role() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A role is required.");
        }
        String role = request.role().trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_ROLES.contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role must be user, manager, or admin.");
        }

        User user = userRepository.findByIdForUpdate(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if ("admin".equals(user.getRole()) && !"admin".equals(role)
                && userRepository.findAllByRoleForUpdate("admin").size() <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The last admin cannot be demoted.");
        }
        user.setRole(role);
        userRepository.save(user);
        return new UserSummary(user.getId(), user.getFullName(), user.getEmail(), user.getRole(), user.getCreatedAt());
    }

    public record RoleUpdate(String role) {}
    public record UserSummary(Long id, String fullName, String email, String role, java.time.LocalDateTime createdAt) {}
}
