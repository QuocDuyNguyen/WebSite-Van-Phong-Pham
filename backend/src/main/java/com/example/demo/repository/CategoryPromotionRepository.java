package com.example.demo.repository;

import com.example.demo.entity.CategoryPromotion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import java.util.List;

public interface CategoryPromotionRepository extends JpaRepository<CategoryPromotion, Long> {
    @Query("SELECT p FROM CategoryPromotion p JOIN FETCH p.category")
    List<CategoryPromotion> findAllWithCategory();
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM CategoryPromotion p JOIN FETCH p.category WHERE p.active = true")
    List<CategoryPromotion> findActiveWithCategoryForUpdate();
}
