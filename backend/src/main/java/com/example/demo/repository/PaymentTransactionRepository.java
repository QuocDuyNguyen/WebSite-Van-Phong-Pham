package com.example.demo.repository;

import com.example.demo.entity.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.time.LocalDateTime;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    boolean existsByEventKey(String eventKey);
    java.util.Optional<PaymentTransaction> findByEventKey(String eventKey);
    List<PaymentTransaction> findByOrderIdOrderByCreatedAtAsc(Long orderId);
    List<PaymentTransaction> findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(LocalDateTime from, LocalDateTime to);
}
