package com.example.demo.service;

import com.example.demo.entity.InventoryMovement;
import com.example.demo.entity.Product;
import com.example.demo.repository.InventoryMovementRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class InventoryMovementServiceTest {
    @Mock
    private InventoryMovementRepository repository;

    @Test
    void recordStoresStockDeltaAndReference() {
        Product product = new Product();
        product.setId(42L);
        product.setName("Studio Notebook");

        new InventoryMovementService(repository).record(
                product, "ORDER_PLACED", 2, 8, 6, "ORDER", 17L, "Stock reserved", 9L);

        ArgumentCaptor<InventoryMovement> movement = ArgumentCaptor.forClass(InventoryMovement.class);
        verify(repository).save(movement.capture());
        assertEquals(42L, movement.getValue().getProductId());
        assertEquals("Studio Notebook", movement.getValue().getProductName());
        assertEquals("ORDER_PLACED", movement.getValue().getMovementType());
        assertEquals(2, movement.getValue().getQuantity());
        assertEquals(8, movement.getValue().getStockBefore());
        assertEquals(6, movement.getValue().getStockAfter());
        assertEquals("ORDER", movement.getValue().getReferenceType());
        assertEquals(17L, movement.getValue().getReferenceId());
        assertEquals(9L, movement.getValue().getActorUserId());
    }
}
