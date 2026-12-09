package com.example.demo.controller;

import com.example.demo.dto.JwtResponse;
import com.example.demo.dto.LoginRequest;
import com.example.demo.dto.MessageResponse;
import com.example.demo.dto.SignupRequest;
import com.example.demo.entity.User;
import com.example.demo.repository.UserRepository;
import com.example.demo.service.LoginAttemptService;
import com.example.demo.service.EmailTokenService;
import com.example.demo.service.SecurityRateLimitService;
import com.example.demo.entity.AccountToken;
import com.example.demo.security.JwtUtils;
import com.example.demo.security.UserDetailsImpl;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;

/**
 * Controller xử lý các chức năng xác thực (Authentication).
 * Bao gồm Đăng nhập, Đăng ký, Lấy thông tin cá nhân và Cập nhật hồ sơ.
 */
@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/auth")
@Slf4j
public class AuthController {
    @Autowired
    AuthenticationManager authenticationManager;

    @Autowired
    UserRepository userRepository;

    @Autowired
    PasswordEncoder encoder;

    @Autowired
    JwtUtils jwtUtils;

    @Autowired
    LoginAttemptService loginAttemptService;

    @Autowired
    EmailTokenService emailTokenService;

    @Autowired
    SecurityRateLimitService securityRateLimitService;

    /**
     * Xử lý yêu cầu đăng nhập của người dùng.
     * Kiểm tra thông tin, tạo và trả về chuỗi JWT token cùng thông tin cơ bản.
     * @param loginRequest Dữ liệu đăng nhập (email, password)
     * @return JWT Token và thông tin User
     */
    @PostMapping("/login")
    public ResponseEntity<?> authenticateUser(@Valid @RequestBody LoginRequest loginRequest) {
        String email = loginRequest.getEmail();
        if (loginAttemptService.isBlocked(email)) {
            log.warn("Login blocked after repeated failures accountKey={}", securityKey(email));
            return ResponseEntity.status(429).body(Map.of("message", "Too many failed login attempts. Try again in 15 minutes."));
        }
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, loginRequest.getPassword()));
            loginAttemptService.recordSuccess(email);
        } catch (AuthenticationException exception) {
            int attempt = loginAttemptService.recordFailure(email);
            log.warn("Login failed accountKey={} attempts={}", securityKey(email), attempt);
            return ResponseEntity.status(401).body(Map.of("message", "Invalid email or password."));
        }

        SecurityContextHolder.getContext().setAuthentication(authentication);
        String jwt = jwtUtils.generateJwtToken(authentication);
        
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();    
        User user = userRepository.findByEmail(userDetails.getUsername()).orElse(null);
        if (user != null && !user.isEmailVerified()) {
            log.warn("Unverified account login blocked accountKey={}", securityKey(userDetails.getUsername()));
            return ResponseEntity.status(403).body(Map.of("message", "Verify your email before signing in."));
        }
        String fullName = user != null ? user.getFullName() : "";
        log.info("Login succeeded userId={} role={}", userDetails.getId(), user != null ? user.getRole() : "user");

        return ResponseEntity.ok(new JwtResponse(jwt, 
                                                 new JwtResponse.UserDto(userDetails.getId(), 
                                                                         userDetails.getUsername(), 
                                                                         fullName,
                                                                         user != null ? user.getRole() : "user")));
    }

    private String securityKey(String email) {
        try {
            byte[] digest = java.security.MessageDigest.getInstance("SHA-256").digest((email == null ? "" : email.trim().toLowerCase()).getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest, 0, 8);
        } catch (java.security.NoSuchAlgorithmException exception) { return "unavailable"; }
    }

    /**
     * Xử lý yêu cầu đăng ký tài khoản mới.
     * Kiểm tra email trùng lặp, mã hóa mật khẩu, lưu vào cơ sở dữ liệu và tự động đăng nhập.
     * @param signUpRequest Dữ liệu đăng ký (họ tên, email, password)
     * @return JWT Token và thông tin User vừa đăng ký
     */
    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@Valid @RequestBody SignupRequest signUpRequest) {
        if (!emailTokenService.isConfigured()) return ResponseEntity.status(503).body(Map.of("error", "Email verification is unavailable until SMTP is configured."));
        if (userRepository.existsByEmail(signUpRequest.getEmail())) {
            return ResponseEntity
                    .badRequest()
                    .body(new MessageResponse("Error: Email is already in use!"));
        }

        User user = new User();
        user.setFullName(signUpRequest.getFullName());
        user.setEmail(signUpRequest.getEmail());
        user.setPasswordHash(encoder.encode(signUpRequest.getPassword()));
        user.setEmailVerified(false);

        userRepository.save(user);
        log.info("User registered userId={}", user.getId());
        try { emailTokenService.send(user, "EMAIL_VERIFICATION"); }
        catch (RuntimeException exception) { log.warn("Verification email could not be sent userId={}", user.getId()); return ResponseEntity.status(503).body(Map.of("error", "Verification email could not be sent. Check SMTP settings or retry later.")); }
        return ResponseEntity.ok(Map.of("message", "Account created. Check your email to verify your account."));
    }

    @lombok.Data public static class EmailTokenRequest { private String email; private String token; }

    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(@RequestBody EmailTokenRequest request, HttpServletRequest httpRequest) {
        if (!securityRateLimitService.allow("verify:" + httpRequest.getRemoteAddr(), 10, 15 * 60 * 1000L)) return ResponseEntity.status(429).body(Map.of("error", "Too many verification attempts. Try again later."));
        AccountToken token = emailTokenService.findValid(request.getToken(), "EMAIL_VERIFICATION");
        if (token == null) { emailTokenService.recordFailedAttempt(request.getToken(), "EMAIL_VERIFICATION"); return ResponseEntity.badRequest().body(Map.of("error", "Verification link is invalid or expired.")); }
        User user = userRepository.findById(token.getUserId()).orElse(null);
        if (user == null) return ResponseEntity.badRequest().body(Map.of("error", "Verification link is invalid or expired."));
        user.setEmailVerified(true); userRepository.save(user); emailTokenService.consume(token);
        return ResponseEntity.ok(Map.of("message", "Email verified. You can now sign in."));
    }

    @PostMapping("/verify-email/resend")
    public ResponseEntity<?> resendVerification(@RequestBody EmailTokenRequest request, HttpServletRequest httpRequest) {
        if (!securityRateLimitService.allow("resend:" + httpRequest.getRemoteAddr(), 5, 60 * 60 * 1000L)) return ResponseEntity.status(429).body(Map.of("error", "Too many requests. Try again later."));
        if (request.getEmail() == null || request.getEmail().isBlank()) return ResponseEntity.badRequest().body(Map.of("error", "Email is required."));
        User user = userRepository.findByEmail(request.getEmail().trim()).orElse(null);
        if (user != null && !user.isEmailVerified() && emailTokenService.isConfigured()) {
            try { emailTokenService.send(user, "EMAIL_VERIFICATION"); } catch (RuntimeException exception) { log.warn("Verification email resend failed userId={}", user.getId()); }
        }
        return ResponseEntity.ok(Map.of("message", "If the account needs verification, a link has been sent."));
    }

    @lombok.Data
    public static class ForgotPasswordRequest { private String email; }

    @lombok.Data
    public static class ResetPasswordRequest { private String token; private String password; }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody ForgotPasswordRequest request, HttpServletRequest httpRequest) {
        if (!securityRateLimitService.allow("forgot:" + httpRequest.getRemoteAddr(), 5, 60 * 60 * 1000L)) return ResponseEntity.status(429).body(Map.of("message", "If this email exists, a reset link has been sent."));
        if (request.getEmail() == null || request.getEmail().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email is required"));
        }
        User user = userRepository.findByEmail(request.getEmail().trim()).orElse(null);
        if (user == null) return ResponseEntity.ok(Map.of("message", "If this email exists, a reset link has been sent."));

        if (emailTokenService.isConfigured()) {
            try { emailTokenService.send(user, "PASSWORD_RESET"); }
            catch (RuntimeException exception) { log.warn("Password reset email request failed or was rate limited userId={}", user.getId()); }
        } else {
            log.warn("Password reset requested while SMTP is not configured userId={}", user.getId());
        }
        return ResponseEntity.ok(Map.of("message", "If this email exists, a reset link has been sent."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetPasswordRequest request, HttpServletRequest httpRequest) {
        if (!securityRateLimitService.allow("reset:" + httpRequest.getRemoteAddr(), 10, 15 * 60 * 1000L)) return ResponseEntity.status(429).body(Map.of("error", "Too many reset attempts. Try again later."));
        if (request.getToken() == null || request.getPassword() == null || request.getPassword().length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Token and a password of at least 6 characters are required."));
        }
        AccountToken token = emailTokenService.findValid(request.getToken(), "PASSWORD_RESET");
        if (token == null) {
            emailTokenService.recordFailedAttempt(request.getToken(), "PASSWORD_RESET");
            return ResponseEntity.badRequest().body(Map.of("error", "Reset link is invalid or has expired."));
        }
        User user = userRepository.findById(token.getUserId()).orElse(null);
        if (user == null) return ResponseEntity.badRequest().body(Map.of("error", "Reset link is invalid or has expired."));
        user.setPasswordHash(encoder.encode(request.getPassword()));
        userRepository.save(user);
        emailTokenService.consume(token);
        return ResponseEntity.ok(new MessageResponse("Password reset successfully."));
    }
    
    /**
     * API tiện ích để cấp quyền Admin cho một tài khoản (Dành cho mục đích thiết lập ban đầu).
     * @param email Email của tài khoản cần cấp quyền
     * @return Thông báo thành công hoặc lỗi
     */
    @GetMapping("/make-admin")
    @PreAuthorize("hasAuthority('admin')")
    public ResponseEntity<?> makeAdmin(@RequestParam String email) {
        User user = userRepository.findByEmail(email).orElse(null);
        if (user != null) {
            user.setRole("admin");
            userRepository.save(user);
            return ResponseEntity.ok(new MessageResponse("User " + email + " is now an admin!"));
        }
        return ResponseEntity.badRequest().body(new MessageResponse("User not found"));
    }
    
    /**
     * Lấy thông tin của người dùng hiện tại đang đăng nhập (dựa trên JWT Token).
     * @param authentication Thông tin xác thực từ Spring Security Context
     * @return Thông tin người dùng hoặc lỗi 401 nếu chưa đăng nhập
     */
    @GetMapping("/me")
    public ResponseEntity<?> getMe(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(401).body(new MessageResponse("Unauthorized"));
        }
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findByEmail(userDetails.getUsername()).orElse(null);
        if (user == null) {
            return ResponseEntity.status(404).body(new MessageResponse("User not found"));
        }
        return ResponseEntity.ok(Map.of("id", user.getId(), "email", user.getEmail(), "full_name", user.getFullName(), "role", user.getRole(), "email_verified", user.isEmailVerified()));
    }

    @lombok.Data
    public static class ProfileUpdateRequest {
        private String fullName;
        private String password;
    }

    /**
     * Cập nhật thông tin hồ sơ của người dùng hiện tại (Tên, Mật khẩu).
     * @param request Dữ liệu cập nhật
     * @param authentication Thông tin xác thực để xác định user nào đang sửa
     * @return Thông báo thành công
     */
    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestBody ProfileUpdateRequest request, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findById(userDetails.getId()).orElse(null);
        if (user != null) {
            if (request.getFullName() != null && !request.getFullName().isEmpty()) {
                user.setFullName(request.getFullName());
            }
            if (request.getPassword() != null && !request.getPassword().isEmpty()) {
                user.setPasswordHash(encoder.encode(request.getPassword()));
            }
            userRepository.save(user);
            return ResponseEntity.ok(new MessageResponse("Profile updated successfully"));
        }
        return ResponseEntity.badRequest().body(new MessageResponse("User not found"));
    }
}
