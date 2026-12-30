package com.example.demo.controller;

import com.example.demo.dto.OrderRequest;
import com.example.demo.entity.Product;
import com.example.demo.entity.ProductVariant;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductVariantRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderControllerVariantTest {
    @InjectMocks private OrderController controller;
    @Mock private ProductRepository productRepository;
    @Mock private ProductVariantRepository productVariantRepository;
    @Mock private Authentication authentication;

    @Test
    void quoteRejectsCombinedQuantityAboveSelectedColorStock() {
        Product product = product(27L, 4);
        ProductVariant variant = variant(3L, product, 3);
        product.setVariants(List.of(variant));
        when(authentication.getAuthorities()).thenReturn(List.of());
        when(productRepository.findById(27L)).thenReturn(Optional.of(product));
        when(productVariantRepository.findById(3L)).thenReturn(Optional.of(variant));

        OrderRequest request = new OrderRequest();
        request.setItems(List.of(item(27L, 3L, 2), item(27L, 3L, 2)));

        assertEquals(HttpStatus.BAD_REQUEST, controller.quoteOrder(request, authentication).getStatusCode());
    }

    @Test
    void quoteRejectsColorFromAnotherProduct() {
        Product product = product(27L, 5);
        ProductVariant color = variant(3L, product, 5);
        product.setVariants(List.of(color));
        Product otherProduct = product(28L, 5);
        ProductVariant otherColor = variant(4L, otherProduct, 5);
        when(authentication.getAuthorities()).thenReturn(List.of());
        when(productRepository.findById(27L)).thenReturn(Optional.of(product));
        when(productVariantRepository.findById(4L)).thenReturn(Optional.of(otherColor));

        OrderRequest request = new OrderRequest();
        request.setItems(List.of(item(27L, 4L, 1)));

        assertEquals(HttpStatus.BAD_REQUEST, controller.quoteOrder(request, authentication).getStatusCode());
    }

    private Product product(Long id, int stock) {
        Product product = new Product();
        product.setId(id);
        product.setName("Test pen");
        product.setStockQuantity(stock);
        return product;
    }

    private ProductVariant variant(Long id, Product product, int stock) {
        ProductVariant variant = new ProductVariant();
        variant.setId(id);
        variant.setProduct(product);
        variant.setStockQuantity(stock);
        variant.setActive(true);
        return variant;
    }

    private OrderRequest.OrderItemRequest item(Long productId, Long variantId, int quantity) {
        OrderRequest.OrderItemRequest item = new OrderRequest.OrderItemRequest();
        item.setProductId(productId);
        item.setVariantId(variantId);
        item.setQuantity(quantity);
        return item;
    }
}
