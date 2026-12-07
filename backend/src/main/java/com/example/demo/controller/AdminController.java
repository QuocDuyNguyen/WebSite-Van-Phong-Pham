package com.example.demo.controller;

import com.example.demo.entity.Category;
import com.example.demo.entity.Order;
import com.example.demo.entity.OrderItem;
import com.example.demo.entity.Product;
import com.example.demo.repository.CategoryRepository;
import com.example.demo.repository.OrderItemRepository;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.WishlistItemRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Controller quản lý các chức năng dành cho Quản trị viên (Admin).
 * Cung cấp các API để quản lý Đơn hàng (Order), Sản phẩm (Product) và Danh mục (Category).
 */
@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAuthority('admin')")
@Slf4j
public class AdminController {

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private WishlistItemRepository wishlistItemRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class AdminOrderDto {
        private Long id;
        private String customerName;
        private String customerEmail;
        private BigDecimal totalAmount;
        private LocalDateTime createdAt;
        private String status;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class AdminOrderItemDto {
        private Long id;
        private Long productId;
        private String productName;
        private String imageUrl;
        private String categoryName;
        private Integer quantity;
        private BigDecimal unitPrice;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class AdminOrderDetailDto {
        private Long id;
        private String customerName;
        private String customerEmail;
        private BigDecimal totalAmount;
        private LocalDateTime createdAt;
        private String status;
        private String shippingAddress;
        private String paymentMethod;
        private List<AdminOrderItemDto> items;
    }

    /**
     * Lấy danh sách tất cả các đơn hàng trong hệ thống.
     * API này chuyển đổi entity Order sang DTO AdminOrderDto để trả về cho Client.
     * @return Danh sách đơn hàng
     */
    @GetMapping("/orders")
    public ResponseEntity<List<AdminOrderDto>> getAllOrders() {
        List<AdminOrderDto> orders = orderRepository.findAll().stream()
            .map(o -> new AdminOrderDto(
                o.getId(),
                o.getUser().getFullName(),
                o.getUser().getEmail(),
                o.getTotalAmount(),
                o.getCreatedAt(),
                o.getStatus()
            )).collect(Collectors.toList());
        return ResponseEntity.ok(orders);
    }

    @GetMapping("/orders/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<AdminOrderDetailDto> getOrderDetail(@PathVariable Long id) {
        return orderRepository.findDetailedById(id)
            .map(order -> {
                List<AdminOrderItemDto> items = order.getItems().stream()
                    .map(item -> toAdminOrderItem(item))
                    .collect(Collectors.toList());
                return ResponseEntity.ok(new AdminOrderDetailDto(
                    order.getId(),
                    order.getUser().getFullName(),
                    order.getUser().getEmail(),
                    order.getTotalAmount(),
                    order.getCreatedAt(),
                    order.getStatus(),
                    order.getShippingAddress(),
                    order.getPaymentMethod(),
                    items
                ));
            })
            .orElseGet(() -> ResponseEntity.notFound().build());
    }

    private AdminOrderItemDto toAdminOrderItem(OrderItem item) {
        Product product = item.getProduct();
        return new AdminOrderItemDto(
            item.getId(),
            product != null ? product.getId() : null,
            product != null ? product.getName() : "Deleted product",
            product != null ? product.getImageUrl() : null,
            product != null ? product.getCategoryName() : "Unavailable",
            item.getQuantity(),
            item.getUnitPrice()
        );
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrderStatusRequest {
        private String status;
    }

    /**
     * Cập nhật trạng thái của một đơn hàng cụ thể.
     * @param id ID của đơn hàng cần cập nhật
     * @param request Dữ liệu chứa trạng thái mới (ví dụ: 'shipped', 'delivered')
     * @return Thông báo thành công hoặc lỗi 404 nếu không tìm thấy đơn hàng
     */
    @Transactional
    @PutMapping("/orders/{id}/status")
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long id, @RequestBody OrderStatusRequest request) {
        if (request.getStatus() == null) {
            return ResponseEntity.badRequest().body("Order status is required.");
        }

        String newStatus = request.getStatus().trim().toLowerCase();
        if (!Set.of("pending", "paid", "shipped", "delivered", "cancelled").contains(newStatus)) {
            return ResponseEntity.badRequest().body("Invalid order status.");
        }

        Order order = orderRepository.findByIdForUpdate(id).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();

        boolean wasCancelled = "cancelled".equalsIgnoreCase(order.getStatus());
        boolean wasDelivered = "delivered".equalsIgnoreCase(order.getStatus());
        boolean isCancelling = "cancelled".equals(newStatus);

        if ((wasCancelled || wasDelivered) && !order.getStatus().equalsIgnoreCase(newStatus)) {
            return ResponseEntity.badRequest().body("Delivered or cancelled orders cannot be updated.");
        }

        if (!wasCancelled && isCancelling
                && !Set.of("pending", "paid").contains(order.getStatus().toLowerCase())) {
            return ResponseEntity.badRequest().body("Only pending or paid orders can be cancelled.");
        }

        if (!wasCancelled && isCancelling) {
            Map<Long, Integer> quantitiesToRestore = new TreeMap<>();
            for (OrderItem item : order.getItems()) {
                if (item.getProduct() != null) {
                    quantitiesToRestore.merge(item.getProduct().getId(), item.getQuantity(), Integer::sum);
                }
            }

            for (Map.Entry<Long, Integer> entry : quantitiesToRestore.entrySet()) {
                Product product = productRepository.findByIdForUpdate(entry.getKey()).orElse(null);
                if (product != null) {
                    int currentStock = product.getStockQuantity() == null ? 0 : product.getStockQuantity();
                    product.setStockQuantity(currentStock + entry.getValue());
                }
            }
            log.info("Inventory restored for cancelled order orderId={} products={}", order.getId(), quantitiesToRestore.size());
        }

        String previousStatus = order.getStatus();
        order.setStatus(newStatus);
        orderRepository.save(order);
        log.info("Order status updated orderId={} from={} to={}", order.getId(), previousStatus, newStatus);
        return ResponseEntity.ok().build();
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductRequest {
        private String name;
        private String description;
        private BigDecimal price;
        private Long categoryId;
        private Integer stockQuantity;
        private String imageUrl;
    }

    /**
     * Thêm mới một sản phẩm vào hệ thống.
     * @param request Dữ liệu sản phẩm mới từ Client
     * @return Thông tin sản phẩm vừa được tạo
     */
    @PostMapping("/products")
    public ResponseEntity<?> createProduct(@RequestBody ProductRequest request) {
        String validationError = validateProductRequest(request);
        if (validationError != null) return ResponseEntity.badRequest().body(Map.of("error", validationError));

        Category category = categoryRepository.findById(request.getCategoryId()).orElse(null);
        if (category == null) return ResponseEntity.badRequest().body(Map.of("error", "Selected category does not exist."));

        Product product = new Product();
        product.setName(request.getName().trim());
        product.setDescription(request.getDescription().trim());
        product.setPrice(request.getPrice());
        product.setStockQuantity(request.getStockQuantity());
        product.setImageUrl(request.getImageUrl().trim());
        product.setCategory(category);
        try {
            productRepository.saveAndFlush(product);
            return ResponseEntity.ok(product);
        } catch (DataIntegrityViolationException exception) {
            return ResponseEntity.badRequest().body(Map.of("error", "Product data violates a database constraint."));
        }
    }

    /**
     * Cập nhật thông tin của một sản phẩm.
     * @param id ID của sản phẩm cần cập nhật
     * @param request Dữ liệu sản phẩm mới
     * @return Sản phẩm sau khi cập nhật hoặc lỗi 404 nếu không tìm thấy
     */
    @PutMapping("/products/{id}")
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody ProductRequest request) {
        String validationError = validateProductRequest(request);
        if (validationError != null) return ResponseEntity.badRequest().body(Map.of("error", validationError));

        Category category = categoryRepository.findById(request.getCategoryId()).orElse(null);
        if (category == null) return ResponseEntity.badRequest().body(Map.of("error", "Selected category does not exist."));

        Product product = productRepository.findById(id).orElse(null);
        if (product != null) {
            product.setName(request.getName().trim());
            product.setDescription(request.getDescription().trim());
            product.setPrice(request.getPrice());
            product.setStockQuantity(request.getStockQuantity());
            product.setImageUrl(request.getImageUrl().trim());
            product.setCategory(category);
            try {
                productRepository.saveAndFlush(product);
                return ResponseEntity.ok(product);
            } catch (DataIntegrityViolationException exception) {
                return ResponseEntity.badRequest().body(Map.of("error", "Product data violates a database constraint."));
            }
        }
        return ResponseEntity.notFound().build();
    }

    private String validateProductRequest(ProductRequest request) {
        if (request.getName() == null || request.getName().isBlank()) return "Product name is required.";
        if (request.getName().trim().length() > 255) return "Product name must not exceed 255 characters.";
        if (request.getDescription() == null || request.getDescription().isBlank()) return "Product details are required.";
        if (request.getPrice() == null || request.getPrice().compareTo(BigDecimal.ZERO) <= 0) return "Price must be greater than zero.";
        if (request.getStockQuantity() == null || request.getStockQuantity() < 0) return "Stock cannot be negative.";
        if (request.getCategoryId() == null) return "Category is required.";
        if (request.getImageUrl() == null || request.getImageUrl().isBlank()) return "Image URL is required.";
        if (request.getImageUrl().trim().length() > 500) return "Image URL must not exceed 500 characters.";
        return null;
    }

    /**
     * Xóa một sản phẩm khỏi hệ thống dựa trên ID.
     * @param id ID của sản phẩm cần xóa
     * @return Thông báo thành công
     */
    @Transactional
    @DeleteMapping("/products/{id}")
    public ResponseEntity<?> deleteProduct(@PathVariable Long id) {
        if (!productRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        wishlistItemRepository.deleteByProductId(id);
        orderItemRepository.unlinkProductFromOrders(id);
        productRepository.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
