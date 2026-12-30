package com.example.demo.service;

import com.example.demo.entity.Order;
import com.example.demo.entity.PaymentTransaction;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.PaymentTransactionRepository;
import com.example.demo.repository.StockReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private final OrderRepository orders;
    private final PaymentTransactionRepository transactions;
    private final OrderLifecycleService lifecycle;
    private final StockReservationRepository reservations;

    @Transactional
    public Order capture(Long orderId, String provider, String reference, String eventKey, BigDecimal amount) {
        Order order = orders.findByIdForUpdate(orderId).orElseThrow(() -> new IllegalArgumentException("Order not found."));
        var prior = transactions.findByEventKey(eventKey);
        if (prior.isPresent()) {
            var recorded = prior.get();
            if (!recorded.getOrderId().equals(orderId) || !"CAPTURE".equals(recorded.getKind()) || !provider.equalsIgnoreCase(recorded.getProvider()) || amount == null || recorded.getAmount().compareTo(amount) != 0)
                throw new IllegalArgumentException("Payment event conflicts with an existing transaction.");
            return order;
        }
        if ("refunded".equals(order.getPaymentStatus()))
            throw new IllegalArgumentException("This order cannot receive payment.");
        if (order.getPaymentMethod() == null || !order.getPaymentMethod().toLowerCase().contains(provider.toLowerCase()))
            throw new IllegalArgumentException("Payment provider does not match the order.");
        if (amount == null || amount.compareTo(order.getTotalAmount()) != 0)
            throw new IllegalArgumentException("Payment amount does not match the order total.");
        if ("paid".equals(order.getPaymentStatus())) throw new IllegalArgumentException("Order is already paid.");
        if (transactions.findByOrderIdOrderByCreatedAtAsc(orderId).stream().anyMatch(txn -> "CAPTURE".equals(txn.getKind())))
            throw new IllegalArgumentException("A payment was already recorded for this order.");
        if ("pending".equals(order.getStatus()) && reservations.findByOrderIdOrderByIdAsc(orderId).stream()
                .anyMatch(hold -> "HELD".equals(hold.getStatus()) && !hold.getExpiresAt().isAfter(LocalDateTime.now()))) {
            lifecycle.cancel(order, true, null);
        }
        transactions.save(transaction(orderId, provider, reference, eventKey, "CAPTURE", amount));
        order.setPaymentStatus("cancelled".equals(order.getStatus()) ? "refund_pending" : "paid");
        order.setPaidAt(LocalDateTime.now());
        if ("pending".equals(order.getStatus())) order.setStatus("paid");
        return order;
    }

    @Transactional
    public Order fail(Long orderId, String provider, String eventKey) {
        Order order = orders.findByIdForUpdate(orderId).orElseThrow(() -> new IllegalArgumentException("Order not found."));
        if (transactions.existsByEventKey(eventKey)) return order;
        if (order.getPaymentMethod() == null || !order.getPaymentMethod().toLowerCase().contains(provider.toLowerCase())) throw new IllegalArgumentException("Payment provider does not match the order.");
        if ("paid".equals(order.getPaymentStatus())) return order;
        transactions.save(transaction(orderId, provider, null, eventKey, "FAILED", BigDecimal.ZERO));
        if ("pending".equals(order.getStatus())) lifecycle.cancel(order, false, null);
        order.setPaymentStatus("failed");
        return order;
    }

    @Transactional
    public Order refund(Long orderId, String provider, String reference, String eventKey, BigDecimal amount) {
        Order order = orders.findByIdForUpdate(orderId).orElseThrow(() -> new IllegalArgumentException("Order not found."));
        if (transactions.existsByEventKey(eventKey)) return order;
        BigDecimal captured = BigDecimal.ZERO;
        BigDecimal refunded = BigDecimal.ZERO;
        for (PaymentTransaction txn : transactions.findByOrderIdOrderByCreatedAtAsc(orderId)) {
            if ("CAPTURE".equals(txn.getKind())) captured = captured.add(txn.getAmount());
            if ("REFUND".equals(txn.getKind())) refunded = refunded.add(txn.getAmount());
        }
        if (amount == null || amount.signum() <= 0 || refunded.add(amount).compareTo(captured) > 0)
            throw new IllegalArgumentException("Refund exceeds the captured balance.");
        transactions.save(transaction(orderId, provider, reference, eventKey, "REFUND", amount));
        order.setPaymentStatus(refunded.add(amount).compareTo(captured) == 0 ? "refunded" : "partially_refunded");
        return order;
    }

    private PaymentTransaction transaction(Long orderId, String provider, String reference, String eventKey, String kind, BigDecimal amount) {
        if (eventKey == null || eventKey.isBlank() || eventKey.length() > 120) throw new IllegalArgumentException("A valid payment event key is required.");
        PaymentTransaction txn = new PaymentTransaction();
        txn.setOrderId(orderId);
        txn.setProvider(provider);
        txn.setReference(reference);
        txn.setEventKey(eventKey);
        txn.setKind(kind);
        txn.setAmount(amount);
        txn.setCreatedAt(LocalDateTime.now());
        return txn;
    }
}
