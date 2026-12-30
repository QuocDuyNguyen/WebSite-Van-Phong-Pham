package com.example.demo.dto;

import com.example.demo.entity.Product;
import com.example.demo.entity.ProductVariant;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** API representation of a product; keeps persistence entities out of REST responses. */
public record ProductResponse(
        Long id,
        CategorySummary category,
        String categoryName,
        String name,
        String description,
        BigDecimal price,
        Integer stockQuantity,
        BigDecimal rating,
        String imageUrl,
        List<VariantSummary> variants,
        LocalDateTime createdAt) {

    public static ProductResponse from(Product product) {
        var category = product.getCategory();
        List<VariantSummary> variants = product.getVariants() == null ? List.of()
                : product.getVariants().stream().map(VariantSummary::from).toList();
        return new ProductResponse(
                product.getId(),
                category == null ? null : new CategorySummary(category.getId(), category.getName(), category.getDescription(), category.getImageUrl()),
                category == null ? "" : category.getName(),
                product.getName(), product.getDescription(), product.getPrice(), product.getStockQuantity(),
                product.getRating(), product.getImageUrl(), variants, product.getCreatedAt());
    }

    public record CategorySummary(Long id, String name, String description, String imageUrl) {}

    public record VariantSummary(Long id, String colorName, String colorHex, String imageUrl, Integer stockQuantity, boolean active) {
        private static VariantSummary from(ProductVariant variant) {
            return new VariantSummary(variant.getId(), variant.getColorName(), variant.getColorHex(), variant.getImageUrl(), variant.getStockQuantity(), variant.isActive());
        }
    }
}
