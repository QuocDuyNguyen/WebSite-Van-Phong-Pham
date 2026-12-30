package com.example.demo.service;

import com.example.demo.entity.InventoryLot;
import com.example.demo.entity.Order;
import com.example.demo.entity.OrderItem;
import com.example.demo.entity.OrderLotAllocation;
import com.example.demo.entity.StockReservation;
import com.example.demo.repository.InventoryLotRepository;
import com.example.demo.repository.OrderLotAllocationRepository;
import com.example.demo.repository.StockReservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class InventoryLotService {
    private final InventoryLotRepository lots;
    private final OrderLotAllocationRepository allocations;
    private final StockReservationRepository reservations;

    @Transactional
    public InventoryLot receive(Long productId, Long variantId, int quantity, BigDecimal unitCost,
                                LocalDateTime receivedAt, LocalDateTime expiresAt, String source) {
        if (quantity <= 0) throw new IllegalArgumentException("Received quantity must be positive.");
        if (unitCost != null && unitCost.signum() < 0) throw new IllegalArgumentException("Unit cost cannot be negative.");
        InventoryLot lot = new InventoryLot();
        lot.setProductId(productId);
        lot.setVariantId(variantId);
        lot.setReceivedAt(receivedAt == null ? LocalDateTime.now() : receivedAt);
        lot.setExpiresAt(expiresAt);
        lot.setUnitCost(unitCost);
        lot.setReceivedQuantity(quantity);
        lot.setRemainingQuantity(quantity);
        lot.setReservedQuantity(0);
        lot.setSource(source);
        return lots.save(lot);
    }

    @Transactional
    public void moveOpeningLotsToVariant(Long productId, Long variantId) {
        for (InventoryLot lot : lots.lockForProduct(productId, null)) lot.setVariantId(variantId);
    }

    @Transactional
    public void removeAvailable(Long productId, Long variantId, int quantity) {
        if (quantity <= 0) return;
        int left = quantity;
        for (InventoryLot lot : pickable(productId, variantId)) {
            int take = Math.min(left, lot.getRemainingQuantity() - lot.getReservedQuantity());
            lot.setRemainingQuantity(lot.getRemainingQuantity() - take);
            left -= take;
            if (left == 0) break;
        }
        if (left > 0) throw new IllegalArgumentException("Not enough unreserved stock in inventory lots.");
    }

    @Transactional
    public void reserve(Order order, Duration ttl) {
        LocalDateTime now = LocalDateTime.now();
        for (OrderItem item : order.getItems()) {
            if (item.getProduct() == null) continue;
            Long productId = item.getProduct().getId();
            Long variantId = item.getVariant() == null ? null : item.getVariant().getId();
            int left = item.getQuantity();
            for (InventoryLot lot : pickable(productId, variantId)) {
                int take = Math.min(left, lot.getRemainingQuantity() - lot.getReservedQuantity());
                if (take <= 0) continue;
                lot.setReservedQuantity(lot.getReservedQuantity() + take);
                OrderLotAllocation allocation = new OrderLotAllocation();
                allocation.setOrderItemId(item.getId());
                allocation.setLotId(lot.getId());
                allocation.setQuantity(take);
                allocation.setStatus("HELD");
                allocations.save(allocation);
                left -= take;
                if (left == 0) break;
            }
            if (left > 0) throw new IllegalArgumentException("Not enough stock in inventory lots for " + item.getProduct().getName());
            StockReservation reservation = new StockReservation();
            reservation.setOrderId(order.getId());
            reservation.setOrderItemId(item.getId());
            reservation.setProductId(productId);
            reservation.setVariantId(variantId);
            reservation.setQuantity(item.getQuantity());
            reservation.setStatus("HELD");
            reservation.setCreatedAt(now);
            reservation.setExpiresAt(now.plus(ttl));
            reservations.save(reservation);
        }
    }

    @Transactional
    public boolean release(Order order, String status) {
        List<StockReservation> held = reservations.findByOrderIdOrderByIdAsc(order.getId()).stream()
                .filter(r -> "HELD".equals(r.getStatus())).toList();
        for (StockReservation reservation : held) {
            for (OrderLotAllocation allocation : allocations.findByOrderItemIdOrderByIdAsc(reservation.getOrderItemId())) {
                if (!"HELD".equals(allocation.getStatus())) continue;
                InventoryLot lot = lots.findByIdForUpdate(allocation.getLotId()).orElseThrow();
                lot.setReservedQuantity(lot.getReservedQuantity() - allocation.getQuantity());
                allocation.setStatus(status);
            }
            reservation.setStatus(status);
        }
        return !held.isEmpty();
    }

    @Transactional
    public void ship(Order order) {
        for (StockReservation reservation : reservations.findByOrderIdOrderByIdAsc(order.getId())) {
            if (!"HELD".equals(reservation.getStatus())) continue;
            for (OrderLotAllocation allocation : allocations.findByOrderItemIdOrderByIdAsc(reservation.getOrderItemId())) {
                if (!"HELD".equals(allocation.getStatus())) continue;
                InventoryLot lot = lots.findByIdForUpdate(allocation.getLotId()).orElseThrow();
                lot.setReservedQuantity(lot.getReservedQuantity() - allocation.getQuantity());
                lot.setRemainingQuantity(lot.getRemainingQuantity() - allocation.getQuantity());
                allocation.setStatus("SHIPPED");
            }
            reservation.setStatus("COMMITTED");
        }
    }

    public List<InventoryLot> list(Long productId) {
        return lots.findByProductIdOrderByReceivedAtAscIdAsc(productId);
    }

    private List<InventoryLot> pickable(Long productId, Long variantId) {
        LocalDateTime now = LocalDateTime.now();
        return lots.lockForProduct(productId, variantId).stream()
                .filter(lot -> lot.getExpiresAt() == null || lot.getExpiresAt().isAfter(now))
                .sorted((a, b) -> {
                    if (a.getExpiresAt() != null || b.getExpiresAt() != null) {
                        int expiry = (a.getExpiresAt() == null ? LocalDateTime.MAX : a.getExpiresAt())
                                .compareTo(b.getExpiresAt() == null ? LocalDateTime.MAX : b.getExpiresAt());
                        if (expiry != 0) return expiry;
                    }
                    int received = a.getReceivedAt().compareTo(b.getReceivedAt());
                    return received != 0 ? received : a.getId().compareTo(b.getId());
                }).toList();
    }
}
