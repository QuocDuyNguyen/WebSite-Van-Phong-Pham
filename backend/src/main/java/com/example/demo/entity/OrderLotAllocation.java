package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "order_lot_allocations")
@Getter
@Setter
public class OrderLotAllocation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "order_item_id", nullable = false)
    private Long orderItemId;
    @Column(name = "lot_id", nullable = false)
    private Long lotId;
    @Column(nullable = false)
    private int quantity;
    @Column(nullable = false, length = 20)
    private String status;
}
