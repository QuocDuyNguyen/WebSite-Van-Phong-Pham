package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "return_requests")
@Getter
@Setter
public class ReturnRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "order_id", nullable = false)
    private Long orderId;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "order_item_id", nullable = false)
    private Long orderItemId;
    @Column(nullable = false)
    private int quantity;
    @Column(nullable = false, length = 24)
    private String status;
    @Column(nullable = false, length = 500)
    private String reason;
    @Column(length = 20)
    private String disposition;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
    @Column(name = "received_at")
    private LocalDateTime receivedAt;
}
