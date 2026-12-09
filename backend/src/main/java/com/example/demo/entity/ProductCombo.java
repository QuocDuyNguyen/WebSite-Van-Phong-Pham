package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "product_combos")
@Getter @Setter @NoArgsConstructor
public class ProductCombo {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, length = 120) private String name;
    @Column(name = "discount_type", nullable = false, length = 20) private String discountType;
    @Column(name = "discount_value", nullable = false, precision = 10, scale = 2) private BigDecimal discountValue;
    @Column(name = "max_uses") private Integer maxUses;
    @Column(name = "used_count", nullable = false) private Integer usedCount = 0;
    @Column(name = "expires_at") private LocalDateTime expiresAt;
    @Column(nullable = false) private boolean active = true;
    @ManyToMany
    @JoinTable(name = "product_combo_items", joinColumns = @JoinColumn(name = "combo_id"), inverseJoinColumns = @JoinColumn(name = "product_id"))
    private Set<Product> products = new HashSet<>();
}
