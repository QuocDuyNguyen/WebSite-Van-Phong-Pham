package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "category_promotions")
@Getter @Setter @NoArgsConstructor
public class CategoryPromotion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, length = 120) private String name;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "category_id", nullable = false) private Category category;
    @Column(name = "minimum_quantity", nullable = false) private Integer minimumQuantity;
    @Column(name = "discount_type", nullable = false, length = 20) private String discountType;
    @Column(name = "discount_value", nullable = false, precision = 10, scale = 2) private BigDecimal discountValue;
    @Column(name = "max_uses") private Integer maxUses;
    @Column(name = "used_count", nullable = false) private Integer usedCount = 0;
    @Column(name = "expires_at") private LocalDateTime expiresAt;
    @Column(nullable = false) private boolean active = true;
}
