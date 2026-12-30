package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "stock_reservations")
@Getter
@Setter
public class StockReservation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "order_id", nullable = false)
    private Long orderId;
    @Column(name = "order_item_id", nullable = false, unique = true)
    private Long orderItemId;
    @Column(name = "product_id", nullable = false)
    private Long productId;
    @Column(name = "variant_id")
    private Long variantId;
    @Column(nullable = false)
    private int quantity;
    @Column(nullable = false, length = 20)
    private String status;
    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
