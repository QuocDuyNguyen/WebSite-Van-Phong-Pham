package com.example.demo.controller;

import com.example.demo.entity.Product;
import com.example.demo.entity.ProductVariant;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductVariantRepository;
import com.example.demo.service.InventoryMovementService;
import com.example.demo.service.InventoryLotService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminProductVariantControllerTest {
    @InjectMocks private AdminProductVariantController controller;
    @Mock private ProductRepository productRepository;
    @Mock private ProductVariantRepository variantRepository;
    @Mock private InventoryMovementService inventoryMovementService;
    @Mock private InventoryLotService inventoryLotService;

    @Test
    void firstColorUsesExistingProductStockWithoutAddingItAgain() {
        Product product = product(10);
        when(productRepository.findByIdForUpdate(27L)).thenReturn(Optional.of(product));
        when(variantRepository.findByProductIdOrderByIdAsc(27L)).thenReturn(List.of());

        var response = controller.create(27L, new AdminProductVariantController.VariantRequest("Black", "#111111", null, 10, true, ""), null);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(10, product.getStockQuantity());
        verify(variantRepository).save(org.mockito.ArgumentMatchers.any(ProductVariant.class));
    }

    @Test
    void changingColorStockAdjustsProductTotalAndRecordsMovement() {
        Product product = product(10);
        ProductVariant variant = new ProductVariant();
        variant.setId(4L);
        variant.setProduct(product);
        variant.setColorName("Black");
        variant.setStockQuantity(2);
        when(productRepository.findByIdForUpdate(27L)).thenReturn(Optional.of(product));
        when(variantRepository.findByIdForUpdate(4L)).thenReturn(Optional.of(variant));
        when(variantRepository.findByProductIdOrderByIdAsc(27L)).thenReturn(List.of(variant));

        var response = controller.update(27L, 4L, new AdminProductVariantController.VariantRequest("Black", "#111111", null, 5, true, "Restock"), null);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(13, product.getStockQuantity());
        assertEquals(5, variant.getStockQuantity());
        verify(inventoryMovementService).record(product, "ADMIN_ADJUSTMENT", 3, 10, 13, "PRODUCT_VARIANT", 4L,
                "Restock", null);
    }

    private Product product(int stock) {
        Product product = new Product();
        product.setId(27L);
        product.setStockQuantity(stock);
        return product;
    }
}
