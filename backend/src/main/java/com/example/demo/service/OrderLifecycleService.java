package com.example.demo.service;

import com.example.demo.entity.*;
import com.example.demo.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.TreeMap;

@Service
@RequiredArgsConstructor
public class OrderLifecycleService {
    private final OrderRepository orders;
    private final ProductRepository products;
    private final ProductVariantRepository variants;
    private final CouponRepository coupons;
    private final OrderStatusHistoryRepository historyRepository;
    private final InventoryMovementService movements;
    private final InventoryLotService lots;

    @Transactional
    public void cancel(Order order, boolean expired, Long actorId) {
        if ("cancelled".equalsIgnoreCase(order.getStatus())) return;
        if (!java.util.Set.of("pending", "paid").contains(order.getStatus().toLowerCase()))
            throw new IllegalArgumentException("Only pending or paid orders can be cancelled.");
        Map<Long, Integer> productQuantities = new TreeMap<>();
        Map<Long, Integer> variantQuantities = new TreeMap<>();
        for (OrderItem item : order.getItems()) {
            if (item.getProduct() != null) productQuantities.merge(item.getProduct().getId(), item.getQuantity(), Integer::sum);
            if (item.getVariant() != null) variantQuantities.merge(item.getVariant().getId(), item.getQuantity(), Integer::sum);
        }
        for (Long productId : productQuantities.keySet()) products.findByIdForUpdate(productId).orElseThrow();
        for (Long variantId : variantQuantities.keySet()) variants.findByIdForUpdate(variantId).orElseThrow();
        boolean hadReservation = lots.release(order, expired ? "EXPIRED" : "RELEASED");
        for (var entry : productQuantities.entrySet()) {
            Product product = products.findByIdForUpdate(entry.getKey()).orElseThrow();
            int before = product.getStockQuantity();
            product.setStockQuantity(before + entry.getValue());
            movements.record(product, "ORDER_CANCELLED", entry.getValue(), before, product.getStockQuantity(),
                    "ORDER", order.getId(), expired ? "Reservation expired" : "Order cancelled", actorId);
        }
        for (var entry : variantQuantities.entrySet()) {
            ProductVariant variant = variants.findByIdForUpdate(entry.getKey()).orElseThrow();
            variant.setStockQuantity(variant.getStockQuantity() + entry.getValue());
        }
        if (!hadReservation) {
            for (OrderItem item : order.getItems()) {
                if (item.getProduct() != null) lots.receive(item.getProduct().getId(), item.getVariant() == null ? null : item.getVariant().getId(),
                        item.getQuantity(), null, LocalDateTime.now(), null, "LEGACY_CANCEL");
            }
        }
        if (order.getCouponCode() != null && !order.getCouponCode().isBlank()) {
            coupons.findByCodeForUpdate(order.getCouponCode()).ifPresent(coupon -> coupon.setUsedCount(Math.max(0, coupon.getUsedCount() - 1)));
        }
        order.setStatus("cancelled");
        order.setFulfillmentStatus("cancelled");
        if ("paid".equals(order.getPaymentStatus())) order.setPaymentStatus("refund_pending");
        else order.setPaymentStatus("cancelled");
        orders.save(order);
        OrderStatusHistory history = new OrderStatusHistory();
        history.setOrderId(order.getId());
        history.setStatus("cancelled");
        history.setNote(expired ? "Reservation expired" : "Order cancelled");
        history.setChangedBy(actorId);
        historyRepository.save(history);
    }

    @Transactional
    public void ship(Order order) {
        if ("shipped".equalsIgnoreCase(order.getStatus()) || "delivered".equalsIgnoreCase(order.getStatus())) return;
        if (!java.util.Set.of("pending", "paid").contains(order.getStatus().toLowerCase()))
            throw new IllegalArgumentException("Order cannot be shipped from this status.");
        if (!isCod(order) && !java.util.Set.of("paid", "legacy_paid").contains(order.getPaymentStatus()))
            throw new IllegalArgumentException("Online payment must be verified before shipping.");
        lots.ship(order);
        order.setFulfillmentStatus("shipped");
    }

    private boolean isCod(Order order) {
        return order.getPaymentMethod() != null && order.getPaymentMethod().toLowerCase().contains("cod");
    }
}
