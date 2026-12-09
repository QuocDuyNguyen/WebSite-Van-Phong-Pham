package com.example.demo.controller;

import com.example.demo.entity.Coupon;
import com.example.demo.repository.CouponRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/coupons")
@RequiredArgsConstructor
public class CouponController {
    private final CouponRepository couponRepository;

    @PostMapping("/validate")
    @Transactional(readOnly = true)
    public ResponseEntity<?> validate(@RequestBody ValidateRequest request) {
        if (request == null || request.getCode() == null || request.getSubtotal() == null || request.getSubtotal().signum() < 0)
            return ResponseEntity.badRequest().body(Map.of("error", "Coupon code and valid subtotal are required."));
        Coupon coupon = couponRepository.findByCodeIgnoreCase(request.getCode().trim()).orElse(null);
        if (coupon == null || !coupon.isActive()) return ResponseEntity.badRequest().body(Map.of("error", "Coupon is unavailable."));
        LocalDateTime now = LocalDateTime.now();
        if (coupon.getStartsAt() != null && now.isBefore(coupon.getStartsAt())) return ResponseEntity.badRequest().body(Map.of("error", "Coupon is not active yet."));
        if (coupon.getExpiresAt() != null && now.isAfter(coupon.getExpiresAt())) return ResponseEntity.badRequest().body(Map.of("error", "Coupon has expired."));
        if (coupon.getMaxUses() != null && coupon.getUsedCount() >= coupon.getMaxUses()) return ResponseEntity.badRequest().body(Map.of("error", "Coupon usage limit has been reached."));
        if (request.getSubtotal().compareTo(coupon.getMinimumOrderAmount()) < 0) return ResponseEntity.badRequest().body(Map.of("error", "Order subtotal does not meet the coupon minimum."));
        BigDecimal discount = calculate(coupon, request.getSubtotal());
        return ResponseEntity.ok(Map.of("code", coupon.getCode(), "discount", discount, "discount_type", coupon.getDiscountType(), "discount_value", coupon.getDiscountValue()));
    }

    public static BigDecimal calculate(Coupon coupon, BigDecimal subtotal) {
        BigDecimal discount = "PERCENT".equalsIgnoreCase(coupon.getDiscountType())
                ? subtotal.multiply(coupon.getDiscountValue()).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP)
                : coupon.getDiscountValue();
        return discount.min(subtotal).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    @Data public static class ValidateRequest { private String code; private BigDecimal subtotal; }
}
