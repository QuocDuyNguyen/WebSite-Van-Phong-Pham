package com.example.demo.controller;

import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.StockReservationRepository;
import com.example.demo.security.UserDetailsImpl;
import com.example.demo.service.PaymentService;
import com.example.demo.service.SePayService;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/payment/sepay")
@RequiredArgsConstructor
public class SePayController {
    private final OrderRepository orders;
    private final SePayService sepay;
    private final PaymentService payments;
    private final StockReservationRepository reservations;

    @GetMapping("/availability")
    public ResponseEntity<?> availability() {
        return ResponseEntity.ok(Map.of("available", sepay.isConfigured(), "environment", "sandbox"));
    }

    @PostMapping("/orders/{id}/checkout")
    @Transactional(readOnly = true)
    public ResponseEntity<?> checkout(@PathVariable Long id, Authentication authentication) {
        long userId = ((UserDetailsImpl) authentication.getPrincipal()).getId();
        var order = orders.findByIdAndUserId(id, userId).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        var holds = reservations.findByOrderIdOrderByIdAsc(id);
        if (holds.isEmpty() || holds.stream().anyMatch(r -> !"HELD".equals(r.getStatus()) || !r.getExpiresAt().isAfter(java.time.LocalDateTime.now())))
            return ResponseEntity.badRequest().body(Map.of("error", "The reservation has expired."));
        return ResponseEntity.ok(sepay.checkout(order));
    }

    @PostMapping("/ipn")
    @Transactional
    public ResponseEntity<?> ipn(@RequestHeader(value = "X-Secret-Key", required = false) String key, @RequestBody JsonNode body) {
        if (!sepay.acceptsSecret(key)) return ResponseEntity.status(401).body(Map.of("error", "Invalid credentials."));
        JsonNode orderData = body.path("order");
        JsonNode transaction = body.path("transaction");
        String invoice = orderData.path("order_invoice_number").asText();
        String reference = transaction.path("transaction_id").asText();
        if (!invoice.matches("STILO-[1-9][0-9]*") || reference.isBlank() || reference.length() > 100 ||
                !"ORDER_PAID".equals(body.path("notification_type").asText()) ||
                !"CAPTURED".equals(orderData.path("order_status").asText()) ||
                !"APPROVED".equals(transaction.path("transaction_status").asText()) ||
                !"PAYMENT".equals(transaction.path("transaction_type").asText()) ||
                !"VND".equals(orderData.path("order_currency").asText()) ||
                !"VND".equals(transaction.path("transaction_currency").asText()))
            return ResponseEntity.badRequest().body(Map.of("error", "Unsupported payment notification."));
        long id;
        BigDecimal orderAmount;
        BigDecimal transactionAmount;
        try {
            id = Long.parseLong(invoice.substring(6));
            orderAmount = new BigDecimal(orderData.path("order_amount").asText());
            transactionAmount = new BigDecimal(transaction.path("transaction_amount").asText());
        } catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "Invalid payment amount.")); }
        var order = orders.findByIdForUpdate(id).orElse(null);
        if (order == null || order.getAmountVnd() == null || order.getAmountVnd().compareTo(orderAmount) != 0 || orderAmount.compareTo(transactionAmount) != 0)
            return ResponseEntity.badRequest().body(Map.of("error", "Payment does not match the order."));
        payments.capture(id, "sepay", reference, "sepay:" + reference, order.getTotalAmount());
        return ResponseEntity.ok(Map.of("success", true));
    }
}
