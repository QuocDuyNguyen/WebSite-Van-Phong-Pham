package com.example.demo.controller;

import com.example.demo.entity.ProductVariant;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductVariantRepository;
import com.example.demo.security.UserDetailsImpl;
import com.example.demo.service.InventoryLotService;
import com.example.demo.service.InventoryMovementService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/products/{productId}/lots")
@PreAuthorize("hasAnyAuthority('admin','manager')")
@RequiredArgsConstructor
public class AdminInventoryLotController {
    private final ProductRepository products;
    private final ProductVariantRepository variants;
    private final InventoryLotService lots;
    private final InventoryMovementService movements;

    public record LotReceipt(Long variantId, Integer quantity, BigDecimal unitCost, LocalDateTime receivedAt,
                             LocalDateTime expiresAt, String reason) { }
    public record StockCount(Long variantId, Integer physicalQuantity, String reason) { }

    @GetMapping
    public ResponseEntity<?> list(@PathVariable Long productId) {
        if (!products.existsById(productId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(lots.list(productId));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> receive(@PathVariable Long productId, @RequestBody LotReceipt request, Authentication authentication) {
        var product = products.findByIdForUpdate(productId).orElse(null);
        if (product == null) return ResponseEntity.notFound().build();
        if (request == null || request.quantity() == null || request.quantity() <= 0 || request.reason() == null || request.reason().isBlank())
            return ResponseEntity.badRequest().body(Map.of("error", "Positive quantity and reason are required."));
        ProductVariant variant = selectedVariant(productId, request.variantId(), product.getVariants().size());
        Long variantId = variant == null ? null : variant.getId();
        if (request.expiresAt() != null && request.receivedAt() != null && !request.expiresAt().isAfter(request.receivedAt()))
            return ResponseEntity.badRequest().body(Map.of("error", "Expiry must be after receipt date."));
        int before = product.getStockQuantity();
        var lot = lots.receive(productId, variantId, request.quantity(), request.unitCost(), request.receivedAt(), request.expiresAt(), "RECEIPT");
        product.setStockQuantity(before + request.quantity());
        if (variant != null) variant.setStockQuantity(variant.getStockQuantity() + request.quantity());
        movements.record(product, "LOT_RECEIVED", request.quantity(), before, product.getStockQuantity(), "LOT", lot.getId(), request.reason().trim(), actorId(authentication));
        return ResponseEntity.ok(lot);
    }

    @PostMapping("/count")
    @Transactional
    public ResponseEntity<?> count(@PathVariable Long productId, @RequestBody StockCount request, Authentication authentication) {
        var product = products.findByIdForUpdate(productId).orElse(null);
        if (product == null) return ResponseEntity.notFound().build();
        if (request == null || request.physicalQuantity() == null || request.physicalQuantity() < 0 || request.reason() == null || request.reason().isBlank())
            return ResponseEntity.badRequest().body(Map.of("error", "Physical count and reason are required."));
        ProductVariant variant = selectedVariant(productId, request.variantId(), product.getVariants().size());
        Long variantId = variant == null ? null : variant.getId();
        var currentLots = lots.list(productId).stream().filter(l -> java.util.Objects.equals(l.getVariantId(), variantId)).toList();
        int physical = currentLots.stream().mapToInt(l -> l.getRemainingQuantity()).sum();
        int held = currentLots.stream().mapToInt(l -> l.getReservedQuantity()).sum();
        if (request.physicalQuantity() < held) return ResponseEntity.badRequest().body(Map.of("error", "Physical count cannot be below reserved stock."));
        int delta = request.physicalQuantity() - physical;
        if (delta > 0) lots.receive(productId, variantId, delta, null, LocalDateTime.now(), null, "STOCK_COUNT");
        if (delta < 0) lots.removeAvailable(productId, variantId, -delta);
        int before = product.getStockQuantity();
        product.setStockQuantity(before + delta);
        if (variant != null) variant.setStockQuantity(variant.getStockQuantity() + delta);
        if (delta != 0) movements.record(product, "STOCK_COUNT", Math.abs(delta), before, product.getStockQuantity(),
                "PRODUCT", productId, request.reason().trim(), actorId(authentication));
        return ResponseEntity.ok(Map.of("physical_quantity", request.physicalQuantity(), "reserved_quantity", held,
                "available_quantity", request.physicalQuantity() - held));
    }

    private ProductVariant selectedVariant(Long productId, Long variantId, int variantCount) {
        if (variantCount > 0 && variantId == null) throw new IllegalArgumentException("Choose a color for this stock operation.");
        if (variantCount == 0 && variantId != null) throw new IllegalArgumentException("This product has no colors.");
        if (variantId == null) return null;
        ProductVariant variant = variants.findByIdForUpdate(variantId).orElseThrow(() -> new IllegalArgumentException("Color not found."));
        if (!variant.getProduct().getId().equals(productId)) throw new IllegalArgumentException("Color does not belong to this product.");
        return variant;
    }

    private Long actorId(Authentication authentication) {
        return authentication != null && authentication.getPrincipal() instanceof UserDetailsImpl u ? u.getId() : null;
    }
}
