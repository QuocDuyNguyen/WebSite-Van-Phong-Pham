package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "inventory_lots")
@Getter
@Setter
public class InventoryLot {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "product_id", nullable = false)
    private Long productId;
    @Column(name = "variant_id")
    private Long variantId;
    @Column(name = "received_at", nullable = false)
    private LocalDateTime receivedAt;
    @Column(name = "expires_at")
    private LocalDateTime expiresAt;
    @Column(name = "unit_cost", precision = 10, scale = 2)
    private BigDecimal unitCost;
    @Column(name = "received_quantity", nullable = false)
    private int receivedQuantity;
    @Column(name = "remaining_quantity", nullable = false)
    private int remainingQuantity;
    @Column(name = "reserved_quantity", nullable = false)
    private int reservedQuantity;
    @Column(length = 40)
    private String source;
}
