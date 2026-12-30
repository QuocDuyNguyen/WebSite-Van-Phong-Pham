package com.example.demo.repository;

import com.example.demo.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.EntityGraph;
import java.util.Optional;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ProductRepository extends JpaRepository<Product, Long> {
    Long countByCategoryId(Long categoryId);

    @EntityGraph(attributePaths = "category")
    List<Product> findByStockQuantityLessThanEqualOrderByStockQuantityAsc(Integer threshold);

    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.category c WHERE " +
           "(:category IS NULL OR :category = '' OR :category = 'All' OR LOWER(c.name) = LOWER(:category) OR CAST(c.id AS string) = :category) AND " +
           "(:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(p.description) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%')))")
    List<Product> filterProducts(@Param("category") String category, @Param("search") String search);

    @EntityGraph(attributePaths = "category")
    @Query(value = "SELECT p FROM Product p LEFT JOIN p.category c WHERE " +
           "(:category IS NULL OR :category = '' OR :category = 'All' OR LOWER(c.name) = LOWER(:category) OR CAST(c.id AS string) = :category) AND " +
           "(:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(p.description) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%')))",
           countQuery = "SELECT COUNT(p) FROM Product p LEFT JOIN p.category c WHERE " +
           "(:category IS NULL OR :category = '' OR :category = 'All' OR LOWER(c.name) = LOWER(:category) OR CAST(c.id AS string) = :category) AND " +
           "(:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(p.description) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%')))" )
    Page<Product> searchProducts(@Param("category") String category, @Param("search") String search, Pageable pageable);

    @EntityGraph(attributePaths = "category")
    @Query(value = "SELECT p FROM Product p LEFT JOIN p.category c WHERE " +
            "(:category IS NULL OR :category = '' OR :category = 'All' OR LOWER(c.name) = LOWER(:category) OR CAST(c.id AS string) = :category) AND " +
            "(:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(p.description) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%'))) AND " +
            "(:minPrice IS NULL OR p.price >= :minPrice) AND (:maxPrice IS NULL OR p.price <= :maxPrice) AND " +
            "(:inStock = false OR p.stockQuantity > 0) AND (:minRating IS NULL OR p.rating >= :minRating)",
            countQuery = "SELECT COUNT(p) FROM Product p LEFT JOIN p.category c WHERE " +
            "(:category IS NULL OR :category = '' OR :category = 'All' OR LOWER(c.name) = LOWER(:category) OR CAST(c.id AS string) = :category) AND " +
            "(:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(p.description) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%'))) AND " +
            "(:minPrice IS NULL OR p.price >= :minPrice) AND (:maxPrice IS NULL OR p.price <= :maxPrice) AND " +
            "(:inStock = false OR p.stockQuantity > 0) AND (:minRating IS NULL OR p.rating >= :minRating)")
    Page<Product> searchFiltered(@Param("category") String category, @Param("search") String search,
                                 @Param("minPrice") java.math.BigDecimal minPrice, @Param("maxPrice") java.math.BigDecimal maxPrice,
                                 @Param("inStock") boolean inStock, @Param("minRating") java.math.BigDecimal minRating, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = "category")
    Optional<Product> findById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Product p WHERE p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);
}
