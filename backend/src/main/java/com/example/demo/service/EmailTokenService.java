package com.example.demo.service;

import com.example.demo.entity.AccountToken;
import com.example.demo.entity.User;
import com.example.demo.repository.AccountTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class EmailTokenService {
    private final AccountTokenRepository tokenRepository;
    private final JavaMailSender mailSender;
    @Value("${spring.mail.host:}") private String mailHost;
    @Value("${spring.mail.username:}") private String fromAddress;
    @Value("${app.frontend-url:http://localhost:5173}") private String frontendUrl;

    public boolean isConfigured() { return mailHost != null && !mailHost.isBlank() && fromAddress != null && !fromAddress.isBlank(); }

    public void send(User user, String purpose) {
        if (!isConfigured()) throw new IllegalStateException("SMTP is not configured. Set MAIL_HOST, MAIL_USERNAME and MAIL_PASSWORD.");
        LocalDateTime now = LocalDateTime.now();
        if (tokenRepository.countByUserIdAndPurposeAndCreatedAtAfter(user.getId(), purpose, now.minusHours(1)) >= 3)
            throw new IllegalStateException("Too many email requests. Try again later.");
        byte[] random = new byte[32];
        new SecureRandom().nextBytes(random);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        AccountToken accountToken = new AccountToken();
        accountToken.setUserId(user.getId()); accountToken.setPurpose(purpose); accountToken.setTokenHash(hash(token));
        accountToken.setExpiresAt(now.plusMinutes(30));
        tokenRepository.save(accountToken);
        String path = "EMAIL_VERIFICATION".equals(purpose) ? "/verify-email#" : "/reset-password#";
        String link = frontendUrl.replaceAll("/$", "") + path + token;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress); message.setTo(user.getEmail());
        message.setSubject("EMAIL_VERIFICATION".equals(purpose) ? "Verify your Stilo account" : "Reset your Stilo password");
        message.setText("Use this one-time link within 30 minutes: " + link);
        mailSender.send(message);
    }

    public AccountToken findValid(String rawToken, String purpose) {
        if (rawToken == null || rawToken.isBlank()) return null;
        return tokenRepository.findByTokenHashAndPurposeAndConsumedAtIsNull(hash(rawToken), purpose).filter(t ->
                t.getExpiresAt().isAfter(LocalDateTime.now()) && t.getAttemptCount() < 5).orElse(null);
    }

    public void recordFailedAttempt(String rawToken, String purpose) {
        if (rawToken == null || rawToken.isBlank()) return;
        tokenRepository.findByTokenHashAndPurposeAndConsumedAtIsNull(hash(rawToken), purpose).ifPresent(token -> {
            token.setAttemptCount(token.getAttemptCount() + 1);
            if (token.getAttemptCount() >= 5) token.setConsumedAt(LocalDateTime.now());
            tokenRepository.save(token);
        });
    }

    public void consume(AccountToken token) {
        token.setConsumedAt(LocalDateTime.now()); tokenRepository.save(token);
    }

    public String hash(String token) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception exception) { throw new IllegalStateException("SHA-256 is unavailable.", exception); }
    }
}
