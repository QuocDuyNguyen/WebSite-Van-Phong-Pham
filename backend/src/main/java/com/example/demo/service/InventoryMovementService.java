package com.example.demo.service;

import com.example.demo.entity.InventoryMovement;
import com.example.demo.entity.Product;
import com.example.demo.repository.InventoryMovementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class InventoryMovementService {
    private final InventoryMovementRepository repository;

    public void record(Product product, String type, int quantity, int before, int after,
                       String referenceType, Long referenceId, String note, Long actorUserId) {
        InventoryMovement movement = new InventoryMovement();
        movement.setProductId(product.getId());
        movement.setProductName(product.getName());
        movement.setMovementType(type);
        movement.setQuantity(quantity);
        movement.setStockBefore(before);
        movement.setStockAfter(after);
        movement.setReferenceType(referenceType);
        movement.setReferenceId(referenceId);
        movement.setNote(note);
        movement.setActorUserId(actorUserId);
        repository.save(movement);
    }
}
