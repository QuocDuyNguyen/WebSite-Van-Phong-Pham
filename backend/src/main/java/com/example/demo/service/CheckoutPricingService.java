package com.example.demo.service;

import com.example.demo.controller.CouponController;
import com.example.demo.entity.CategoryPromotion;
import com.example.demo.entity.Coupon;
import com.example.demo.entity.Product;
import com.example.demo.entity.ProductCombo;
import com.example.demo.repository.CategoryPromotionRepository;
import com.example.demo.repository.CouponRepository;
import com.example.demo.repository.ProductComboRepository;
import com.example.demo.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CheckoutPricingService {
    private final ProductRepository productRepository;
    private final CouponRepository couponRepository;
    private final ProductComboRepository comboRepository;
    private final CategoryPromotionRepository categoryPromotionRepository;

    @Transactional
    public Quote calculate(Map<Long, Integer> quantities, Map<Long, Product> products, String couponCode, boolean lockUsage) {
        BigDecimal subtotal = BigDecimal.ZERO;
        for (var entry : quantities.entrySet()) {
            Product product = products.get(entry.getKey());
            if (product == null || entry.getValue() == null || entry.getValue() <= 0) throw new IllegalArgumentException("Cart contains an invalid product or quantity.");
            subtotal = subtotal.add(product.getPrice().multiply(BigDecimal.valueOf(entry.getValue())));
        }
        BigDecimal couponDiscount = BigDecimal.ZERO;
        List<String> applied = new ArrayList<>();
        if (couponCode != null && !couponCode.isBlank()) {
            Coupon coupon = (lockUsage ? couponRepository.findByCodeForUpdate(couponCode.trim()) : couponRepository.findByCodeIgnoreCase(couponCode.trim())).orElse(null);
            if (!isAvailable(coupon == null ? null : coupon.isActive(), coupon == null ? null : coupon.getExpiresAt(), coupon == null ? null : coupon.getMaxUses(), coupon == null ? null : coupon.getUsedCount())
                    || coupon.getStartsAt() != null && LocalDateTime.now().isBefore(coupon.getStartsAt())
                    || subtotal.compareTo(coupon.getMinimumOrderAmount()) < 0) throw new IllegalArgumentException("Coupon is invalid or no longer applicable.");
            couponDiscount = CouponController.calculate(coupon, subtotal);
            applied.add(coupon.getCode());
            if (lockUsage) coupon.setUsedCount(coupon.getUsedCount() + 1);
        }

        BigDecimal comboDiscount = BigDecimal.ZERO;
        List<ProductCombo> combos = lockUsage ? comboRepository.findActiveWithProductsForUpdate() : comboRepository.findAllWithProducts().stream().filter(ProductCombo::isActive).toList();
        for (ProductCombo combo : combos) {
            if (!isAvailable(combo.isActive(), combo.getExpiresAt(), combo.getMaxUses(), combo.getUsedCount())) continue;
            Set<Long> requiredIds = combo.getProducts().stream().map(Product::getId).collect(java.util.stream.Collectors.toSet());
            if (requiredIds.size() < 2 || !requiredIds.stream().allMatch(id -> quantities.getOrDefault(id, 0) > 0)) continue;
            BigDecimal eligibleSubtotal = requiredIds.stream().map(id -> products.get(id).getPrice().multiply(BigDecimal.valueOf(quantities.get(id))))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            comboDiscount = comboDiscount.add(discount(combo.getDiscountType(), combo.getDiscountValue(), eligibleSubtotal));
            applied.add(combo.getName());
            if (lockUsage) combo.setUsedCount(combo.getUsedCount() + 1);
        }

        BigDecimal groupDiscount = BigDecimal.ZERO;
        List<CategoryPromotion> promotions = lockUsage ? categoryPromotionRepository.findActiveWithCategoryForUpdate() : categoryPromotionRepository.findAllWithCategory().stream().filter(CategoryPromotion::isActive).toList();
        for (CategoryPromotion promotion : promotions) {
            if (!isAvailable(promotion.isActive(), promotion.getExpiresAt(), promotion.getMaxUses(), promotion.getUsedCount())) continue;
            int eligibleQuantity = 0;
            BigDecimal eligibleSubtotal = BigDecimal.ZERO;
            for (var entry : quantities.entrySet()) {
                Product product = products.get(entry.getKey());
                if (product.getCategory() != null && product.getCategory().getId().equals(promotion.getCategory().getId())) {
                    eligibleQuantity += entry.getValue();
                    eligibleSubtotal = eligibleSubtotal.add(product.getPrice().multiply(BigDecimal.valueOf(entry.getValue())));
                }
            }
            if (eligibleQuantity < promotion.getMinimumQuantity()) continue;
            groupDiscount = groupDiscount.add(discount(promotion.getDiscountType(), promotion.getDiscountValue(), eligibleSubtotal));
            applied.add(promotion.getName());
            if (lockUsage) promotion.setUsedCount(promotion.getUsedCount() + 1);
        }

        BigDecimal requestedDiscount = couponDiscount.add(comboDiscount).add(groupDiscount);
        BigDecimal totalDiscount = requestedDiscount.min(subtotal).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal shipping = subtotal.compareTo(new BigDecimal("10.00")) > 0 ? BigDecimal.ZERO : new BigDecimal("0.95");
        BigDecimal total = subtotal.subtract(totalDiscount).add(shipping).setScale(2, RoundingMode.HALF_UP);
        return new Quote(subtotal.setScale(2, RoundingMode.HALF_UP), couponDiscount.setScale(2, RoundingMode.HALF_UP),
                comboDiscount.add(groupDiscount).min(subtotal.subtract(couponDiscount).max(BigDecimal.ZERO)).setScale(2, RoundingMode.HALF_UP),
                totalDiscount, shipping, total, applied);
    }

    @Transactional(readOnly = true)
    public Quote quote(List<Long> productIds, List<Integer> itemQuantities, String couponCode) {
        if (productIds == null || itemQuantities == null || productIds.isEmpty() || productIds.size() != itemQuantities.size()) throw new IllegalArgumentException("Cart is empty or invalid.");
        Map<Long, Integer> quantities = new java.util.TreeMap<>();
        for (int i = 0; i < productIds.size(); i++) {
            Long id = productIds.get(i); Integer quantity = itemQuantities.get(i);
            if (id == null || quantity == null || quantity <= 0) throw new IllegalArgumentException("Cart contains an invalid product or quantity.");
            quantities.merge(id, quantity, Integer::sum);
        }
        Map<Long, Product> products = new java.util.HashMap<>();
        for (Long id : quantities.keySet()) products.put(id, productRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Product not found.")));
        return calculate(quantities, products, couponCode, false);
    }

    private boolean isAvailable(Boolean active, LocalDateTime expiry, Integer maxUses, Integer usedCount) {
        return Boolean.TRUE.equals(active) && (expiry == null || LocalDateTime.now().isBefore(expiry)) && (maxUses == null || usedCount != null && usedCount < maxUses);
    }

    private BigDecimal discount(String type, BigDecimal value, BigDecimal eligibleAmount) {
        BigDecimal result = "PERCENT".equalsIgnoreCase(type)
                ? eligibleAmount.multiply(value).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP) : value;
        return result.max(BigDecimal.ZERO).min(eligibleAmount);
    }

    public record Quote(BigDecimal subtotal, BigDecimal couponDiscount, BigDecimal promotionDiscount,
                        BigDecimal totalDiscount, BigDecimal shipping, BigDecimal total, List<String> appliedPromotions) { }
}
