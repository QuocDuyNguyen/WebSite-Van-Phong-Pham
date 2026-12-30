package com.example.demo.repository;

import com.example.demo.entity.StockReservation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;

public interface StockReservationRepository extends JpaRepository<StockReservation, Long> {
    List<StockReservation> findByOrderIdOrderByIdAsc(Long orderId);
    @Query("SELECT DISTINCT r.orderId FROM StockReservation r WHERE r.status = 'HELD' AND r.expiresAt <= :now ORDER BY r.orderId")
    List<Long> findExpiredOrderIds(@Param("now") LocalDateTime now);
}
