package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import org.hibernate.annotations.CreationTimestamp;
import java.util.List;
import java.util.ArrayList;

@Entity
@Table(
    name = "orders",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_order_user_checkout_key",
        columnNames = {"user_id", "checkout_key"}
    )
)
@Data
@NoArgsConstructor
public class Order {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private String status = "pending";

    @Column(name = "payment_status", nullable = false, length = 20)
    private String paymentStatus = "unpaid";

    @Column(name = "fulfillment_status", nullable = false, length = 20)
    private String fulfillmentStatus = "unfulfilled";

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "exchange_rate", precision = 18, scale = 6)
    private BigDecimal exchangeRate;
    @Column(name = "exchange_rate_at")
    private LocalDateTime exchangeRateAt;
    @Column(name = "amount_vnd", precision = 18, scale = 0)
    private BigDecimal amountVnd;

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "shipping_address", nullable = false, columnDefinition = "TEXT")
    private String shippingAddress;

    @Column(name = "payment_method", length = 100)
    private String paymentMethod;

    @Column(name = "payment_expiry", length = 50)
    private String paymentExpiry;

    @Column(name = "checkout_key", length = 100)
    private String checkoutKey;

    @Column(name = "customer_received_at")
    private LocalDateTime customerReceivedAt;

    @Column(name = "tracking_carrier", length = 100)
    private String trackingCarrier;

    @Column(name = "tracking_number", length = 100)
    private String trackingNumber;

    @Column(name = "tracking_url", length = 500)
    private String trackingUrl;

    @Column(name = "coupon_code", length = 50)
    private String couponCode;

    @Column(name = "discount_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderItem> items = new ArrayList<>();
}
