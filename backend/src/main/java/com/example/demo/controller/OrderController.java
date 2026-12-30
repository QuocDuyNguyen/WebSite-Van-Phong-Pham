package com.example.demo.controller;

import com.example.demo.dto.OrderRequest;
import com.example.demo.entity.Order;
import com.example.demo.entity.Coupon;
import com.example.demo.entity.OrderItem;
import com.example.demo.entity.OrderStatusHistory;
import com.example.demo.entity.Product;
import com.example.demo.entity.ProductVariant;
import com.example.demo.entity.User;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.CouponRepository;
import com.example.demo.controller.CouponController;
import com.example.demo.repository.OrderStatusHistoryRepository;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductVariantRepository;
import com.example.demo.repository.UserRepository;
import com.example.demo.service.InventoryMovementService;
import com.example.demo.service.InventoryLotService;
import com.example.demo.service.ExchangeRateService;
import com.example.demo.service.SePayService;
import com.example.demo.exception.ExchangeRateUnavailableException;
import com.example.demo.service.CheckoutPricingService;
import com.example.demo.security.UserDetailsImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.LocalDateTime;
import java.time.Duration;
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
    CheckoutPricingService checkoutPricingService;

    @Autowired
    OrderStatusHistoryRepository orderStatusHistoryRepository;

    @Autowired
    UserRepository userRepository;

    @Autowired
    ProductRepository productRepository;

    @Autowired
    ProductVariantRepository productVariantRepository;

    @Autowired
    InventoryMovementService inventoryMovementService;

    @Autowired
    InventoryLotService inventoryLotService;

    @Autowired ExchangeRateService exchangeRateService;
    @Autowired SePayService sePayService;

    @PostMapping("/quote")
    public ResponseEntity<?> quoteOrder(@RequestBody OrderRequest request, Authentication authentication) {
        if (isStaff(authentication)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Staff accounts cannot make purchases."));
        }
        try {
            if (request == null || request.getItems() == null) return ResponseEntity.badRequest().body(Map.of("error", "Cart is empty or invalid."));
            Map<Long, Integer> productQuantities = new TreeMap<>();
            Map<Long, Integer> variantQuantities = new TreeMap<>();
            for (OrderRequest.OrderItemRequest item : request.getItems()) {
                if (item.getProductId() == null || item.getQuantity() == null || item.getQuantity() <= 0) {
                    throw new IllegalArgumentException("Cart contains an invalid product or quantity.");
                }
                Product product = productRepository.findById(item.getProductId()).orElseThrow(() -> new IllegalArgumentException("Product not found."));
                productQuantities.merge(product.getId(), item.getQuantity(), Integer::sum);
                Long variantId = resolveVariantId(product, item);
                if (variantId == null && !product.getVariants().isEmpty()) throw new IllegalArgumentException("Select a color for " + product.getName());
                if (variantId != null) {
                    ProductVariant variant = productVariantRepository.findById(variantId).orElseThrow(() -> new IllegalArgumentException("Selected color is unavailable."));
                    if (!variant.isActive() || !variant.getProduct().getId().equals(product.getId())) throw new IllegalArgumentException("Selected color is unavailable.");
                    variantQuantities.merge(variantId, item.getQuantity(), Integer::sum);
                }
            }
            for (var entry : productQuantities.entrySet()) {
                Product product = productRepository.findById(entry.getKey()).orElseThrow();
                if (product.getStockQuantity() < entry.getValue()) throw new IllegalArgumentException("Not enough stock for product: " + product.getName());
            }
            for (var entry : variantQuantities.entrySet()) {
                ProductVariant variant = productVariantRepository.findById(entry.getKey()).orElseThrow();
                if (variant.getStockQuantity() < entry.getValue()) throw new IllegalArgumentException("Selected color is out of stock.");
            }
            List<Long> productIds = request.getItems().stream().map(OrderRequest.OrderItemRequest::getProductId).toList();
            List<Integer> quantities = request.getItems().stream().map(OrderRequest.OrderItemRequest::getQuantity).toList();
            var pricing = checkoutPricingService.quote(productIds, quantities, request.getCouponCode());
            if (!"sepay".equalsIgnoreCase(request.getPaymentMethod())) return ResponseEntity.ok(pricing);
            if (!sePayService.isConfigured()) return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", "SePay sandbox is not configured. Please choose COD."));
            try {
                var rate = exchangeRateService.currentUsdToVnd();
                Map<String, Object> result = new LinkedHashMap<>();
                result.put("subtotal", pricing.subtotal());
                result.put("couponDiscount", pricing.couponDiscount());
                result.put("promotionDiscount", pricing.promotionDiscount());
                result.put("totalDiscount", pricing.totalDiscount());
                result.put("shipping", pricing.shipping());
                result.put("total", pricing.total());
                result.put("appliedPromotions", pricing.appliedPromotions());
                result.put("exchangeRate", rate.rate());
                result.put("exchangeRateAt", rate.updatedAt());
                result.put("amountVnd", pricing.total().multiply(rate.rate()).setScale(0, RoundingMode.HALF_UP));
                return ResponseEntity.ok(result);
            } catch (IllegalStateException exception) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", exception.getMessage()));
            }
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage()));
        }
    }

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
            @Valid @RequestBody OrderRequest orderRequest,
            @RequestHeader(value = "Idempotency-Key", required = false) String checkoutKey,
            Authentication authentication) {
        if (isStaff(authentication)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Staff accounts cannot make purchases."));
        }
        if (checkoutKey == null || checkoutKey.isBlank() || checkoutKey.length() > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "A valid Idempotency-Key is required"));
        }

        if (orderRequest.getItems() == null || orderRequest.getItems().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Cart is empty"));
        }

        if (orderRequest.getShippingAddress() == null || orderRequest.getShippingAddress().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Shipping address is required"));
        }

        if (orderRequest.getPaymentMethod() == null || !java.util.Set.of("cod", "sepay").contains(orderRequest.getPaymentMethod().toLowerCase())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Choose a valid payment method."));
        }

        if ("sepay".equalsIgnoreCase(orderRequest.getPaymentMethod()) && !sePayService.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", "SePay sandbox is not configured. Please choose COD."));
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
        order.setPaymentStatus("unpaid");
        order.setFulfillmentStatus("unfulfilled");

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

        Map<Long, Integer> requestedVariantQuantities = new TreeMap<>();
        for (OrderRequest.OrderItemRequest itemReq : orderRequest.getItems()) {
            Product product = products.get(itemReq.getProductId());
            Long variantId = resolveVariantId(product, itemReq);
            if (variantId == null && !product.getVariants().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Select a color for " + product.getName()));
            }
            if (variantId != null) {
                requestedVariantQuantities.merge(variantId, itemReq.getQuantity(), Integer::sum);
            }
        }
        Map<Long, ProductVariant> variants = new LinkedHashMap<>();
        for (Map.Entry<Long, Integer> entry : requestedVariantQuantities.entrySet()) {
            ProductVariant variant = productVariantRepository.findByIdForUpdate(entry.getKey()).orElse(null);
            if (variant == null || !variant.isActive() || variant.getStockQuantity() < entry.getValue()
                    || !products.containsKey(variant.getProduct().getId())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Selected color is unavailable or out of stock."));
            }
            variants.put(entry.getKey(), variant);
        }

        for (OrderRequest.OrderItemRequest itemReq : orderRequest.getItems()) {
            Product product = products.get(itemReq.getProductId());

            OrderItem item = new OrderItem();
            item.setOrder(order);
            item.setProduct(product);
            Long variantId = resolveVariantId(product, itemReq);
            if (variantId != null) {
                ProductVariant variant = variants.get(variantId);
                if (!variant.getProduct().getId().equals(product.getId())) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Color does not belong to the selected product."));
                }
                item.setVariant(variant);
            }
            item.setQuantity(itemReq.getQuantity());
            item.setUnitPrice(product.getPrice());
            order.getItems().add(item);

        }
        CheckoutPricingService.Quote quote;
        try {
            quote = checkoutPricingService.calculate(requestedQuantities, products, orderRequest.getCouponCode(), true);
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage()));
        }

        requestedQuantities.forEach((productId, quantity) -> {
            Product product = products.get(productId);
            int stockBefore = product.getStockQuantity();
            int stockAfter = stockBefore - quantity;
            product.setStockQuantity(stockAfter);
        });
        requestedVariantQuantities.forEach((variantId, quantity) -> {
            ProductVariant variant = variants.get(variantId);
            variant.setStockQuantity(variant.getStockQuantity() - quantity);
        });

        BigDecimal totalAmount = quote.total();
        order.setCouponCode(orderRequest.getCouponCode());
        order.setDiscountAmount(quote.totalDiscount());
        order.setTotalAmount(totalAmount);
        if ("sepay".equalsIgnoreCase(order.getPaymentMethod())) {
            ExchangeRateService.Quote rate;
            try {
                rate = exchangeRateService.currentUsdToVnd();
            } catch (IllegalStateException exception) {
                throw new ExchangeRateUnavailableException("Current USD/VND exchange rate is unavailable. No order was placed.", exception);
            }
            order.setExchangeRate(rate.rate());
            order.setExchangeRateAt(java.time.LocalDateTime.ofInstant(rate.updatedAt(), java.time.ZoneOffset.UTC));
            order.setAmountVnd(totalAmount.multiply(rate.rate()).setScale(0, RoundingMode.HALF_UP));
            if (order.getAmountVnd().signum() <= 0) throw new IllegalArgumentException("Invalid converted amount.");
        }
        orderRepository.saveAndFlush(order);
        inventoryLotService.reserve(order, "cod".equalsIgnoreCase(order.getPaymentMethod()) ? Duration.ofHours(24) : Duration.ofMinutes(15));
        OrderStatusHistory initialHistory = new OrderStatusHistory();
        initialHistory.setOrderId(order.getId());
        initialHistory.setStatus("pending");
        initialHistory.setNote("Order placed");
        initialHistory.setChangedBy(user.getId());
        orderStatusHistoryRepository.save(initialHistory);
        requestedQuantities.forEach((productId, quantity) -> {
            Product product = products.get(productId);
            int stockAfter = product.getStockQuantity();
            inventoryMovementService.record(product, "ORDER_PLACED", quantity, stockAfter + quantity, stockAfter,
                    "ORDER", order.getId(), "Stock reserved for checkout", user.getId());
        });
        log.info("Order created orderId={} userId={} itemCount={} total={}", order.getId(), user.getId(), order.getItems().size(), totalAmount);

        return ResponseEntity.ok(Map.of(
            "order_id", order.getId(),
            "status", order.getStatus(),
            "duplicate", false
        ));
    }

    private Long resolveVariantId(Product product, OrderRequest.OrderItemRequest itemReq) {
        if (itemReq.getVariantId() != null) return itemReq.getVariantId();
        if (product.getVariants().size() == 1 && product.getVariants().get(0).isActive()) {
            return product.getVariants().get(0).getId();
        }
        return null;
    }

    private boolean isStaff(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> "admin".equals(authority.getAuthority()) || "manager".equals(authority.getAuthority()));
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getOrderDetail(@PathVariable Long id, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        return orderRepository.findByIdAndUserId(id, userDetails.getId())
                .<ResponseEntity<?>>map(order -> ResponseEntity.ok(toOrderDetail(order)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/confirm-received")
    @Transactional
    public ResponseEntity<?> confirmOrderReceived(@PathVariable Long id, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        Order order = orderRepository.findByIdAndUserIdForUpdate(id, userDetails.getId()).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        if (!"delivered".equalsIgnoreCase(order.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Only delivered orders can be confirmed as received."));
        }
        if (order.getCustomerReceivedAt() == null) {
            order.setCustomerReceivedAt(java.time.LocalDateTime.now());
            orderRepository.save(order);
            OrderStatusHistory history = new OrderStatusHistory();
            history.setOrderId(order.getId());
            history.setStatus("received");
            history.setNote("Customer confirmed delivery");
            history.setChangedBy(userDetails.getId());
            orderStatusHistoryRepository.save(history);
        }
        return ResponseEntity.ok(Map.of("customer_received_at", order.getCustomerReceivedAt()));
    }

    private Map<String, Object> toOrderDetail(Order order) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (OrderItem item : order.getItems()) {
            Product product = item.getProduct();
            Map<String, Object> itemData = new LinkedHashMap<>();
            itemData.put("id", item.getId());
            itemData.put("quantity", item.getQuantity());
            itemData.put("unit_price", item.getUnitPrice());
            if (item.getVariant() != null) {
                itemData.put("variant_id", item.getVariant().getId());
                itemData.put("color_name", item.getVariant().getColorName());
            }
            Map<String, Object> productData = new LinkedHashMap<>();
            productData.put("id", product.getId());
            productData.put("name", product.getName());
            productData.put("image_url", item.getVariant() != null && item.getVariant().getImageUrl() != null && !item.getVariant().getImageUrl().isBlank()
                    ? item.getVariant().getImageUrl() : product.getImageUrl());
            productData.put("category_name", product.getCategoryName());
            itemData.put("product", productData);
            items.add(itemData);
        }

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("id", order.getId());
        detail.put("status", order.getStatus());
        detail.put("payment_status", order.getPaymentStatus());
        detail.put("fulfillment_status", order.getFulfillmentStatus());
        detail.put("paid_at", order.getPaidAt());
        detail.put("amount_vnd", order.getAmountVnd());
        detail.put("exchange_rate", order.getExchangeRate());
        detail.put("total_amount", order.getTotalAmount());
        detail.put("shipping_address", order.getShippingAddress());
        detail.put("payment_method", order.getPaymentMethod());
        detail.put("payment_expiry", order.getPaymentExpiry());
        detail.put("created_at", order.getCreatedAt());
        detail.put("customer_received_at", order.getCustomerReceivedAt());
        detail.put("tracking_carrier", order.getTrackingCarrier());
        detail.put("tracking_number", order.getTrackingNumber());
        detail.put("tracking_url", order.getTrackingUrl());
        detail.put("coupon_code", order.getCouponCode());
        detail.put("discount_amount", order.getDiscountAmount());
        detail.put("status_history", orderStatusHistoryRepository.findByOrderIdOrderByCreatedAtAsc(order.getId()).stream().map(history -> {
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("status", history.getStatus());
            event.put("note", history.getNote());
            event.put("created_at", history.getCreatedAt());
            return event;
        }).toList());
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
