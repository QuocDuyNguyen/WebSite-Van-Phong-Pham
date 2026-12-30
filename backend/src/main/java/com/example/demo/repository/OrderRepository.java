package com.example.demo.repository;

import com.example.demo.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.List;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findByUserId(Long userId);

    @EntityGraph(attributePaths = "user")
    List<Order> findAllWithUserByOrderByCreatedAtDesc();

    Optional<Order> findByUserIdAndCheckoutKey(Long userId, String checkoutKey);

    @EntityGraph(attributePaths = {"items", "items.product", "items.product.category"})
    Optional<Order> findByIdAndUserId(Long id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id AND o.user.id = :userId")
    Optional<Order> findByIdAndUserIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);

    @EntityGraph(attributePaths = {"user", "items", "items.product", "items.product.category"})
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findDetailedById(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT COUNT(o) FROM Order o WHERE LOWER(o.status) IN ('paid','shipped','delivered') AND o.createdAt >= :fromDate AND o.createdAt < :toDate")
    long countSuccessfulBetween(@Param("fromDate") LocalDateTime fromDate, @Param("toDate") LocalDateTime toDate);

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE LOWER(o.status) IN ('paid','shipped','delivered') AND o.createdAt >= :fromDate AND o.createdAt < :toDate")
    BigDecimal sumSuccessfulBetween(@Param("fromDate") LocalDateTime fromDate, @Param("toDate") LocalDateTime toDate);

    @Query("SELECT COALESCE(AVG(o.totalAmount), 0) FROM Order o WHERE LOWER(o.status) IN ('paid','shipped','delivered') AND o.createdAt >= :fromDate AND o.createdAt < :toDate")
    BigDecimal averageSuccessfulBetween(@Param("fromDate") LocalDateTime fromDate, @Param("toDate") LocalDateTime toDate);

    @Query("SELECT o FROM Order o WHERE LOWER(o.status) IN ('paid','shipped','delivered') AND o.createdAt >= :fromDate AND o.createdAt < :toDate ORDER BY o.createdAt ASC")
    List<Order> findSuccessfulBetween(@Param("fromDate") LocalDateTime fromDate, @Param("toDate") LocalDateTime toDate);
}
