package com.example.demo.controller;

import com.example.demo.service.PaymentService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

@RestController
@RequestMapping("/api/payment/events")
@RequiredArgsConstructor
public class PaymentWebhookController {
    private final PaymentService payments;
    private final ObjectMapper mapper;
    @Value("${app.payment.webhook-secret:}")
    private String secret;

    public record PaymentEvent(Long orderId, String provider, String eventId, String reference, String status, BigDecimal amount) { }

    @PostMapping
    public ResponseEntity<?> receive(@RequestBody String body, @RequestHeader(value = "X-Stilo-Signature", required = false) String signature) throws Exception {
        if (secret == null || secret.isBlank()) return ResponseEntity.status(503).body("Payment webhook is not configured.");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String expected = HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
        if (signature == null || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII), signature.getBytes(StandardCharsets.US_ASCII)))
            return ResponseEntity.status(401).body("Invalid signature.");
        PaymentEvent event = mapper.readValue(body, PaymentEvent.class);
        if (event.orderId() == null || event.eventId() == null || event.provider() == null || !java.util.Set.of("card", "momo").contains(event.provider().toLowerCase()))
            return ResponseEntity.badRequest().body("Invalid payment event.");
        if ("captured".equalsIgnoreCase(event.status())) return ResponseEntity.ok(payments.capture(event.orderId(), event.provider(), event.reference(), event.eventId(), event.amount()));
        if ("failed".equalsIgnoreCase(event.status())) return ResponseEntity.ok(payments.fail(event.orderId(), event.provider(), event.eventId()));
        return ResponseEntity.badRequest().body("Unsupported payment event status.");
    }
}
