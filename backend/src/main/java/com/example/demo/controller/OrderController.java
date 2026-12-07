package com.example.demo.controller;

import com.example.demo.dto.OrderRequest;
import com.example.demo.entity.Order;
import com.example.demo.entity.OrderItem;
import com.example.demo.entity.Product;
import com.example.demo.entity.User;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.UserRepository;
import com.example.demo.security.UserDetailsImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.ArrayList;
import java.util.TreeMap;
import lombok.extern.slf4j.Slf4j;
import java.util.regex.Pattern;

/**
 * Controller xử lý các yêu cầu liên quan đến Đơn hàng (Order) của người dùng.
 * Bao gồm xem danh sách đơn hàng cá nhân và tạo đơn hàng mới (Checkout).
 */
@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/orders")
@Slf4j
public class OrderController {
    private static final Pattern EXPIRY_PATTERN = Pattern.compile("^(0[1-9]|1[0-2])/\\d{2}$");
    private static final DateTimeFormatter EXPIRY_FORMATTER = DateTimeFormatter.ofPattern("MM/yy");

    @Autowired
    OrderRepository orderRepository;

    @Autowired
    UserRepository userRepository;

    @Autowired
    ProductRepository productRepository;

    /**
     * Lấy danh sách lịch sử đơn hàng của người dùng hiện tại đang đăng nhập.
     * @param authentication Thông tin xác thực để lấy ID người dùng
     * @return Danh sách các đơn hàng
     */
    @GetMapping
    public ResponseEntity<List<Order>> getUserOrders(Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        List<Order> orders = orderRepository.findByUserId(userDetails.getId());
        return ResponseEntity.ok(orders);
    }

    /**
     * Tạo một đơn hàng mới từ giỏ hàng (Checkout).
     * Kiểm tra tính hợp lệ của giỏ hàng, địa chỉ giao hàng và hạn sử dụng thẻ thanh toán.
     * @param orderRequest Dữ liệu đơn hàng bao gồm danh sách sản phẩm, địa chỉ, thanh toán
     * @param authentication Thông tin người dùng đang thực hiện đặt hàng
     * @return Đơn hàng vừa tạo thành công hoặc lỗi xác thực
     */
    @PostMapping
    @Transactional
    public ResponseEntity<?> createOrder(
            @RequestBody OrderRequest orderRequest,
            @RequestHeader(value = "Idempotency-Key", required = false) String checkoutKey,
            Authentication authentication) {
        if (checkoutKey == null || checkoutKey.isBlank() || checkoutKey.length() > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "A valid Idempotency-Key is required"));
        }

        if (orderRequest.getItems() == null || orderRequest.getItems().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Cart is empty"));
        }

        if (orderRequest.getShippingAddress() == null || orderRequest.getShippingAddress().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Shipping address is required"));
        }

        boolean isCardPayment = orderRequest.getPaymentMethod() != null
                && orderRequest.getPaymentMethod().toLowerCase().contains("card");
        if (isCardPayment && (orderRequest.getPaymentExpiry() == null || isCardExpired(orderRequest.getPaymentExpiry()))) {
            return ResponseEntity.badRequest().body(Map.of("error", "This card has expired. Please use a card with a future expiry date."));
        }

        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        User user = userRepository.findByIdForUpdate(userDetails.getId()).orElse(null);

        if (user == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "User not found"));
        }

        Order existingOrder = orderRepository.findByUserIdAndCheckoutKey(user.getId(), checkoutKey.trim()).orElse(null);
        if (existingOrder != null) {
            log.info("Duplicate checkout prevented userId={} orderId={}", user.getId(), existingOrder.getId());
            return ResponseEntity.ok(Map.of(
                "order_id", existingOrder.getId(),
                "status", existingOrder.getStatus(),
                "duplicate", true
            ));
        }

        Order order = new Order();
        order.setUser(user);
        order.setCheckoutKey(checkoutKey.trim());
        order.setShippingAddress(orderRequest.getShippingAddress());
        order.setPaymentMethod(orderRequest.getPaymentMethod());
        order.setPaymentExpiry(orderRequest.getPaymentExpiry());
        order.setStatus("pending");

        Map<Long, Integer> requestedQuantities = new TreeMap<>();

        for (OrderRequest.OrderItemRequest itemReq : orderRequest.getItems()) {
            if (itemReq.getProductId() == null || itemReq.getQuantity() == null || itemReq.getQuantity() <= 0) {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid order item"));
            }

            requestedQuantities.merge(itemReq.getProductId(), itemReq.getQuantity(), Integer::sum);
        }

        Map<Long, Product> products = new LinkedHashMap<>();
        for (Map.Entry<Long, Integer> request : requestedQuantities.entrySet()) {
            Product product = productRepository.findByIdForUpdate(request.getKey()).orElse(null);
            if (product == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Product not found: " + request.getKey()));
            }

            if (product.getStockQuantity() < request.getValue()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Not enough stock for product: " + product.getName()));
            }
            products.put(request.getKey(), product);
        }

        BigDecimal totalAmount = BigDecimal.ZERO;
        for (OrderRequest.OrderItemRequest itemReq : orderRequest.getItems()) {
            Product product = products.get(itemReq.getProductId());

            OrderItem item = new OrderItem();
            item.setOrder(order);
            item.setProduct(product);
            item.setQuantity(itemReq.getQuantity());
            item.setUnitPrice(product.getPrice());
            order.getItems().add(item);

            totalAmount = totalAmount.add(product.getPrice().multiply(new BigDecimal(itemReq.getQuantity())));
        }

        requestedQuantities.forEach((productId, quantity) -> {
            Product product = products.get(productId);
            product.setStockQuantity(product.getStockQuantity() - quantity);
        });

        BigDecimal shippingFee = totalAmount.compareTo(new BigDecimal("10.00")) > 0 ? BigDecimal.ZERO : new BigDecimal("0.95");
        totalAmount = totalAmount.add(shippingFee).setScale(2, RoundingMode.HALF_UP);
        order.setTotalAmount(totalAmount);
        orderRepository.save(order);
        log.info("Order created orderId={} userId={} itemCount={} total={}", order.getId(), user.getId(), order.getItems().size(), totalAmount);

        return ResponseEntity.ok(Map.of(
            "order_id", order.getId(),
            "status", order.getStatus(),
            "duplicate", false
        ));
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getOrderDetail(@PathVariable Long id, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        return orderRepository.findByIdAndUserId(id, userDetails.getId())
                .<ResponseEntity<?>>map(order -> ResponseEntity.ok(toOrderDetail(order)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    private Map<String, Object> toOrderDetail(Order order) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (OrderItem item : order.getItems()) {
            Product product = item.getProduct();
            Map<String, Object> itemData = new LinkedHashMap<>();
            itemData.put("id", item.getId());
            itemData.put("quantity", item.getQuantity());
            itemData.put("unit_price", item.getUnitPrice());
            Map<String, Object> productData = new LinkedHashMap<>();
            productData.put("id", product.getId());
            productData.put("name", product.getName());
            productData.put("image_url", product.getImageUrl());
            productData.put("category_name", product.getCategoryName());
            itemData.put("product", productData);
            items.add(itemData);
        }

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("id", order.getId());
        detail.put("status", order.getStatus());
        detail.put("total_amount", order.getTotalAmount());
        detail.put("shipping_address", order.getShippingAddress());
        detail.put("payment_method", order.getPaymentMethod());
        detail.put("payment_expiry", order.getPaymentExpiry());
        detail.put("created_at", order.getCreatedAt());
        detail.put("items", items);
        return detail;
    }

    /**
     * Kiểm tra xem thẻ thanh toán (định dạng MM/yy) đã hết hạn hay chưa.
     * @param expiryDate Chuỗi hạn sử dụng thẻ
     * @return true nếu thẻ đã hết hạn hoặc sai định dạng, false nếu còn hạn
     */
    private boolean isCardExpired(String expiryDate) {
        String normalizedExpiryDate = expiryDate.trim();
        if (!EXPIRY_PATTERN.matcher(normalizedExpiryDate).matches()) {
            return true;
        }

        try {
            YearMonth expiryMonth = YearMonth.parse(normalizedExpiryDate, EXPIRY_FORMATTER);
            YearMonth currentMonth = YearMonth.now();
            return expiryMonth.isBefore(currentMonth);
        } catch (DateTimeParseException ex) {
            return true;
        }
    }
}
