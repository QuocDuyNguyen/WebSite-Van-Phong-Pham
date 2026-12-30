package com.example.demo.controller;

import com.example.demo.entity.Product;
import com.example.demo.entity.ProductVariant;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductVariantRepository;
import com.example.demo.security.UserDetailsImpl;
import com.example.demo.service.InventoryMovementService;
import com.example.demo.service.InventoryLotService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/products/{productId}/variants")
@RequiredArgsConstructor
public class AdminProductVariantController {
    private final ProductRepository productRepository;
    private final ProductVariantRepository variantRepository;
    private final InventoryMovementService inventoryMovementService;
    private final InventoryLotService inventoryLotService;

    public record VariantRequest(
            @NotBlank @Size(max = 80) String colorName,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$") String colorHex,
            @Size(max = 500) String imageUrl,
            @NotNull @Min(0) Integer stockQuantity,
            boolean active,
            String reason) { }

    @GetMapping
    public List<ProductVariant> list(@PathVariable Long productId) {
        return variantRepository.findByProductIdOrderByIdAsc(productId);
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> create(@PathVariable Long productId, @Valid @RequestBody VariantRequest request, Authentication authentication) {
        Product product = productRepository.findByIdForUpdate(productId).orElse(null);
        if (product == null) return ResponseEntity.notFound().build();
        List<ProductVariant> existing = variantRepository.findByProductIdOrderByIdAsc(productId);
        if (existing.stream().anyMatch(v -> v.getColorName().equalsIgnoreCase(request.colorName().trim()))) {
            return ResponseEntity.badRequest().body(Map.of("error", "This color already exists for the product."));
        }
        if (request.imageUrl() != null && request.imageUrl().length() > 500) {
            return ResponseEntity.badRequest().body(Map.of("error", "Image URL is too long."));
        }
        if (existing.isEmpty() && !request.stockQuantity().equals(product.getStockQuantity())) {
            return ResponseEntity.badRequest().body(Map.of("error", "First color must start with the product's current stock. Adjust it before adding another color."));
        }
        if (!request.active() && request.stockQuantity() > 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Set stock to zero before disabling a color."));
        }
        if (!existing.isEmpty() && request.stockQuantity() > 0 && (request.reason() == null || request.reason().isBlank()))
            return ResponseEntity.badRequest().body(Map.of("error", "Reason is required when adding stock."));
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        copy(variant, request);
        variantRepository.save(variant);
        variantRepository.flush();
        if (existing.isEmpty()) {
            inventoryLotService.moveOpeningLotsToVariant(productId, variant.getId());
        } else {
            int before = product.getStockQuantity();
            product.setStockQuantity(before + request.stockQuantity());
            if (request.stockQuantity() > 0) inventoryLotService.receive(productId, variant.getId(), request.stockQuantity(), null, null, null, "ADMIN_ADJUSTMENT");
            if (request.stockQuantity() > 0) inventoryMovementService.record(product, "ADMIN_ADJUSTMENT", request.stockQuantity(), before,
                    product.getStockQuantity(), "PRODUCT_VARIANT", variant.getId(), request.reason().trim(), actorId(authentication));
        }
        return ResponseEntity.ok(variant);
    }

    @PutMapping("/{variantId}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Long productId, @PathVariable Long variantId, @Valid @RequestBody VariantRequest request, Authentication authentication) {
        Product product = productRepository.findByIdForUpdate(productId).orElse(null);
        if (product == null) return ResponseEntity.notFound().build();
        ProductVariant variant = variantRepository.findByIdForUpdate(variantId).orElse(null);
        if (variant == null || !variant.getProduct().getId().equals(productId)) return ResponseEntity.notFound().build();
        if (variantRepository.findByProductIdOrderByIdAsc(productId).stream().anyMatch(v -> !v.getId().equals(variantId) && v.getColorName().equalsIgnoreCase(request.colorName().trim()))) {
            return ResponseEntity.badRequest().body(Map.of("error", "This color already exists for the product."));
        }
        if (request.imageUrl() != null && request.imageUrl().length() > 500) {
            return ResponseEntity.badRequest().body(Map.of("error", "Image URL is too long."));
        }
        if (!request.active() && request.stockQuantity() > 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Set stock to zero before disabling a color."));
        }
        int delta = request.stockQuantity() - variant.getStockQuantity();
        if (delta != 0 && (request.reason() == null || request.reason().isBlank()))
            return ResponseEntity.badRequest().body(Map.of("error", "Reason is required when changing stock."));
        if (product.getStockQuantity() + delta < 0) return ResponseEntity.badRequest().body(Map.of("error", "Invalid stock adjustment."));
        int before = product.getStockQuantity();
        copy(variant, request);
        product.setStockQuantity(before + delta);
        if (delta > 0) inventoryLotService.receive(productId, variantId, delta, null, null, null, "ADMIN_ADJUSTMENT");
        else if (delta < 0) inventoryLotService.removeAvailable(productId, variantId, -delta);
        if (delta != 0) inventoryMovementService.record(product, "ADMIN_ADJUSTMENT", Math.abs(delta), before,
                product.getStockQuantity(), "PRODUCT_VARIANT", variant.getId(), request.reason().trim(), actorId(authentication));
        return ResponseEntity.ok(variant);
    }

    private Long actorId(Authentication authentication) {
        return authentication != null && authentication.getPrincipal() instanceof UserDetailsImpl userDetails ? userDetails.getId() : null;
    }

    private void copy(ProductVariant variant, VariantRequest request) {
        variant.setColorName(request.colorName().trim());
        variant.setColorHex(request.colorHex());
        variant.setImageUrl(request.imageUrl() == null ? null : request.imageUrl().trim());
        variant.setStockQuantity(request.stockQuantity());
        variant.setActive(request.active());
    }
}
