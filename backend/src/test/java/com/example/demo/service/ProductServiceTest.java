package com.example.demo.service;

import com.example.demo.entity.Product;
import com.example.demo.dto.ProductResponse;
import com.example.demo.exception.ResourceNotFoundException;
import com.example.demo.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {
    @Mock
    private ProductRepository productRepository;

    @Test
    void searchClampsPageSizeAndUsesSafeSortField() {
        ProductService service = new ProductService(productRepository);
        when(productRepository.searchFiltered(eq("Studio Tools"), eq("pen"), isNull(), isNull(), eq(false), isNull(), org.mockito.ArgumentMatchers.any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(product(1L, "Pen"))));

        Page<ProductResponse> result = service.search(" Studio Tools ", " pen ", -5, 500, "unsafeField", "asc");

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(productRepository).searchFiltered(eq("Studio Tools"), eq("pen"), isNull(), isNull(), eq(false), isNull(), pageable.capture());
        assertEquals(0, pageable.getValue().getPageNumber());
        assertEquals(100, pageable.getValue().getPageSize());
        assertEquals("createdAt: ASC", pageable.getValue().getSort().toString());
        assertEquals(1, result.getTotalElements());
        assertEquals("Pen", result.getContent().get(0).name());
    }

    @Test
    void findByIdThrowsWhenProductDoesNotExist() {
        ProductService service = new ProductService(productRepository);
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.findById(99L));
    }

    private Product product(Long id, String name) {
        Product product = new Product();
        product.setId(id);
        product.setName(name);
        product.setPrice(BigDecimal.TEN);
        product.setStockQuantity(1);
        return product;
    }
}
