package com.example.demo.controller;

import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.PaymentTransactionRepository;
import com.example.demo.service.PaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/admin/orders/{orderId}/payments")
@PreAuthorize("hasAnyAuthority('admin','manager')")
@RequiredArgsConstructor
public class AdminPaymentController {
    private final OrderRepository orders;
    private final PaymentTransactionRepository transactions;
    private final PaymentService payments;

    public record PaymentRequest(BigDecimal amount, String reference, String eventKey) { }

    @GetMapping
    public ResponseEntity<?> list(@PathVariable Long orderId) {
        if (!orders.existsById(orderId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(transactions.findByOrderIdOrderByCreatedAtAsc(orderId));
    }

    @PostMapping("/cod-collected")
    public ResponseEntity<?> collectCod(@PathVariable Long orderId, @RequestBody PaymentRequest request) {
        var order = orders.findById(orderId).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        if (order.getPaymentMethod() == null || !order.getPaymentMethod().toLowerCase().contains("cod") || !"delivered".equalsIgnoreCase(order.getStatus()))
            return ResponseEntity.badRequest().body("COD collection is available only after delivery.");
        return ResponseEntity.ok(payments.capture(orderId, "cod", request.reference(), request.eventKey(), request.amount()));
    }

    @PostMapping("/refund-recorded")
    @PreAuthorize("hasAuthority('admin')")
    public ResponseEntity<?> recordRefund(@PathVariable Long orderId, @RequestBody PaymentRequest request) {
        var order = orders.findById(orderId).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        if (request.reference() == null || request.reference().isBlank()) return ResponseEntity.badRequest().body("Refund reference is required.");
        return ResponseEntity.ok(payments.refund(orderId, order.getPaymentMethod(), request.reference(), request.eventKey(), request.amount()));
    }
}
