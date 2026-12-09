package com.example.demo.repository;

import com.example.demo.entity.ProductCombo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import java.util.List;

public interface ProductComboRepository extends JpaRepository<ProductCombo, Long> {
    @Query("SELECT DISTINCT c FROM ProductCombo c LEFT JOIN FETCH c.products")
    List<ProductCombo> findAllWithProducts();
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT DISTINCT c FROM ProductCombo c LEFT JOIN FETCH c.products WHERE c.active = true")
    List<ProductCombo> findActiveWithProductsForUpdate();
}
