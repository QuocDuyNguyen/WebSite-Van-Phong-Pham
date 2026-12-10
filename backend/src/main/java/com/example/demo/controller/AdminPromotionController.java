package com.example.demo.controller;

import com.example.demo.entity.CategoryPromotion;
import com.example.demo.entity.Product;
import com.example.demo.entity.ProductCombo;
import com.example.demo.repository.CategoryPromotionRepository;
import com.example.demo.repository.CategoryRepository;
import com.example.demo.repository.ProductComboRepository;
import com.example.demo.repository.ProductRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin/promotions")
@PreAuthorize("hasAuthority('admin')")
@RequiredArgsConstructor
public class AdminPromotionController {
    private final ProductComboRepository comboRepository;
    private final CategoryPromotionRepository categoryPromotionRepository;
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    @GetMapping
    public Map<String, Object> list() {
        List<Map<String, Object>> combos = comboRepository.findAllWithProducts().stream().map(combo -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", combo.getId()); row.put("name", combo.getName()); row.put("discount_type", combo.getDiscountType());
            row.put("discount_value", combo.getDiscountValue()); row.put("used_count", combo.getUsedCount()); row.put("max_uses", combo.getMaxUses());
            row.put("active", combo.isActive()); row.put("expires_at", combo.getExpiresAt()); row.put("product_names", combo.getProducts().stream().map(Product::getName).toList());
            return row;
        }).toList();
        List<Map<String, Object>> groups = categoryPromotionRepository.findAllWithCategory().stream().map(promotion -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", promotion.getId()); row.put("name", promotion.getName()); row.put("category_id", promotion.getCategory().getId());
            row.put("category_name", promotion.getCategory().getName()); row.put("minimum_quantity", promotion.getMinimumQuantity());
            row.put("discount_type", promotion.getDiscountType()); row.put("discount_value", promotion.getDiscountValue());
            row.put("used_count", promotion.getUsedCount()); row.put("max_uses", promotion.getMaxUses()); row.put("active", promotion.isActive()); row.put("expires_at", promotion.getExpiresAt());
            return row;
        }).toList();
        return Map.of("combos", combos, "category_promotions", groups);
    }

    @PostMapping("/combos")
    public Map<String, Object> createCombo(@RequestBody ComboRequest request) {
        validateDiscount(request.getDiscountType(), request.getDiscountValue());
        if (request.getProductIds() == null || request.getProductIds().stream().distinct().count() < 2) throw new IllegalArgumentException("Select at least two distinct products.");
        Set<Product> products = request.getProductIds().stream().map(id -> productRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Product not found."))).collect(Collectors.toSet());
        ProductCombo combo = new ProductCombo(); combo.setName(requiredName(request.getName())); combo.setProducts(products);
        combo.setDiscountType(request.getDiscountType().toUpperCase()); combo.setDiscountValue(request.getDiscountValue());
        combo.setMaxUses(request.getMaxUses()); combo.setExpiresAt(request.getExpiresAt());
        ProductCombo saved = comboRepository.save(combo);
        return Map.of("id", saved.getId(), "name", saved.getName());
    }

    @PostMapping("/category")
    public Map<String, Object> createCategoryPromotion(@RequestBody CategoryRequest request) {
        validateDiscount(request.getDiscountType(), request.getDiscountValue());
        if (request.getMinimumQuantity() == null || request.getMinimumQuantity() < 2) throw new IllegalArgumentException("Minimum quantity must be at least 2.");
        CategoryPromotion promotion = new CategoryPromotion(); promotion.setName(requiredName(request.getName()));
        promotion.setCategory(categoryRepository.findById(request.getCategoryId()).orElseThrow(() -> new IllegalArgumentException("Category not found.")));
        promotion.setMinimumQuantity(request.getMinimumQuantity()); promotion.setDiscountType(request.getDiscountType().toUpperCase());
        promotion.setDiscountValue(request.getDiscountValue()); promotion.setMaxUses(request.getMaxUses()); promotion.setExpiresAt(request.getExpiresAt());
        CategoryPromotion saved = categoryPromotionRepository.save(promotion);
        return Map.of("id", saved.getId(), "name", saved.getName());
    }

    private void validateDiscount(String type, BigDecimal value) {
        if (type == null || (!type.equalsIgnoreCase("PERCENT") && !type.equalsIgnoreCase("FIXED")) || value == null || value.signum() <= 0
                || (type.equalsIgnoreCase("PERCENT") && value.compareTo(new BigDecimal("100")) > 0)) throw new IllegalArgumentException("Discount type or value is invalid.");
    }

    private String requiredName(String name) {
        if (name == null || name.isBlank() || name.length() > 120) throw new IllegalArgumentException("Promotion name is required and must be 120 characters or fewer.");
        return name.trim();
    }

    @Data public static class ComboRequest { private String name; private List<Long> productIds; private String discountType; private BigDecimal discountValue; private Integer maxUses; private LocalDateTime expiresAt; }
    @Data public static class CategoryRequest { private String name; private Long categoryId; private Integer minimumQuantity; private String discountType; private BigDecimal discountValue; private Integer maxUses; private LocalDateTime expiresAt; }
}
