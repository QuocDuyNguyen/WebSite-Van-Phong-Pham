package com.example.demo.controller;

import com.example.demo.dto.ProductResponse;
import com.example.demo.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controller xử lý các yêu cầu liên quan đến Sản phẩm (Product) hiển thị cho người dùng.
 * Bao gồm lấy toàn bộ danh sách sản phẩm và lấy chi tiết một sản phẩm.
 */
@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {
    private final ProductService productService;

    /**
     * Lấy danh sách tất cả các sản phẩm đang có trong hệ thống.
     * @return Danh sách các đối tượng Product
     */
    @GetMapping
    @Operation(summary = "List products", description = "Searches by product name, description, or category while preserving the legacy array response.")
    public List<ProductResponse> getAllProducts(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search) {
        return productService.findAll(category, search);
    }

    @GetMapping("/search")
    @Operation(summary = "Search and paginate products")
    public Page<ProductResponse> searchProducts(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String direction,
            @RequestParam(required = false) java.math.BigDecimal minPrice,
            @RequestParam(required = false) java.math.BigDecimal maxPrice,
            @RequestParam(defaultValue = "false") boolean inStock,
            @RequestParam(required = false) java.math.BigDecimal minRating) {
        return productService.search(category, search, minPrice, maxPrice, inStock, minRating, page, size, sortBy, direction);
    }

    /**
     * Lấy thông tin chi tiết của một sản phẩm dựa trên ID.
     * @param id ID của sản phẩm cần tìm
     * @return Thông tin sản phẩm hoặc lỗi 404 Not Found nếu không tồn tại
     */
    @GetMapping("/{id}")
    @Operation(summary = "Get a product by ID")
    public ResponseEntity<ProductResponse> getProductById(@PathVariable Long id) {
        return ResponseEntity.ok(productService.findById(id));
    }
}
