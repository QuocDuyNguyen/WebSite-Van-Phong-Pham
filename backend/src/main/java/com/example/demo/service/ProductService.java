package com.example.demo.service;

import com.example.demo.entity.Product;
import com.example.demo.exception.ResourceNotFoundException;
import com.example.demo.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProductService {
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "name", "price", "rating", "stockQuantity", "createdAt", "category");
    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public List<Product> findAll(String category, String search) {
        return productRepository.filterProducts(normalize(category), normalize(search));
    }

    @Transactional(readOnly = true)
    public Page<Product> search(String category, String search, int page, int size, String sortBy, String direction) {
        return search(category, search, null, null, false, null, page, size, sortBy, direction);
    }

    @Transactional(readOnly = true)
    public Page<Product> search(String category, String search, java.math.BigDecimal minPrice, java.math.BigDecimal maxPrice,
                                boolean inStock, java.math.BigDecimal minRating, int page, int size, String sortBy, String direction) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        String safeSort = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "createdAt";
        Sort.Direction safeDirection = "asc".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
        String sortProperty = "category".equals(safeSort) ? "category.name" : safeSort;
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(safeDirection, sortProperty));
        log.debug("Searching products category={}, search={}, page={}, size={}, sort={}:{}", category, search, safePage, safeSize, safeSort, safeDirection);
        return productRepository.searchFiltered(normalize(category), normalize(search), minPrice, maxPrice, inStock, minRating, pageable);
    }

    @Transactional(readOnly = true)
    public Product findById(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + id));
    }

    private String normalize(String value) {
        return value == null ? null : value.trim();
    }
}
