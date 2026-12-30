package com.example.demo.service;

import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.StockReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class ReservationExpiryJob {
    private final StockReservationRepository reservations;
    private final OrderRepository orders;
    private final OrderLifecycleService lifecycle;

    @Scheduled(fixedDelayString = "${app.reservation.expiry-poll-ms:60000}")
    @Transactional
    public void expire() {
        for (Long id : reservations.findExpiredOrderIds(LocalDateTime.now())) {
            var order = orders.findByIdForUpdate(id).orElse(null);
            if (order == null || "paid".equals(order.getPaymentStatus()) || !"pending".equalsIgnoreCase(order.getStatus())) continue;
            var held = reservations.findByOrderIdOrderByIdAsc(id).stream()
                    .anyMatch(r -> "HELD".equals(r.getStatus()) && !r.getExpiresAt().isAfter(LocalDateTime.now()));
            if (held) lifecycle.cancel(order, true, null);
        }
    }
}
