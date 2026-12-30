package com.example.demo.repository;

import com.example.demo.entity.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    @Modifying
    @Transactional
    @Query("UPDATE OrderItem oi SET oi.product = null WHERE oi.product.id = :productId")
    void unlinkProductFromOrders(@Param("productId") Long productId);

    @Query("SELECT oi.product.id, oi.product.name, SUM(oi.quantity), SUM(oi.unitPrice * oi.quantity) FROM OrderItem oi WHERE oi.order.paymentStatus IN ('paid','partially_refunded','refund_pending') AND oi.order.paidAt >= :fromDate AND oi.order.paidAt < :toDate GROUP BY oi.product.id, oi.product.name ORDER BY SUM(oi.quantity) DESC")
    List<Object[]> findBestSellersBetween(@Param("fromDate") LocalDateTime fromDate, @Param("toDate") LocalDateTime toDate);
}
