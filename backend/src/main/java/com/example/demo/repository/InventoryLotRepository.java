package com.example.demo.repository;

import com.example.demo.entity.InventoryLot;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface InventoryLotRepository extends JpaRepository<InventoryLot, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM InventoryLot l WHERE l.productId = :productId AND ((:variantId IS NULL AND l.variantId IS NULL) OR l.variantId = :variantId) ORDER BY l.receivedAt ASC, l.id ASC")
    List<InventoryLot> lockForProduct(@Param("productId") Long productId, @Param("variantId") Long variantId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM InventoryLot l WHERE l.id = :id")
    Optional<InventoryLot> findByIdForUpdate(@Param("id") Long id);

    List<InventoryLot> findByProductIdOrderByReceivedAtAscIdAsc(Long productId);
}
