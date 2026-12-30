package com.example.demo.controller;

import com.example.demo.entity.OrderItem;
import com.example.demo.entity.ReturnRequest;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductVariantRepository;
import com.example.demo.repository.ReturnRequestRepository;
import com.example.demo.security.UserDetailsImpl;
import com.example.demo.service.InventoryLotService;
import com.example.demo.service.InventoryMovementService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;

@RestController
@RequiredArgsConstructor
public class ReturnController {
    private final OrderRepository orders;
    private final ReturnRequestRepository returns;
    private final ProductRepository products;
    private final ProductVariantRepository variants;
    private final InventoryLotService lots;
    private final InventoryMovementService movements;

    public record ReturnCreate(Long orderItemId, Integer quantity, String reason) { }
    public record Inspection(String disposition, String note) { }

    @GetMapping("/api/orders/{orderId}/returns")
    public ResponseEntity<?> customerList(@PathVariable Long orderId, Authentication authentication) {
        Long userId = ((UserDetailsImpl) authentication.getPrincipal()).getId();
        if (orders.findByIdAndUserId(orderId, userId).isEmpty()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(returns.findByOrderIdOrderByCreatedAtAsc(orderId));
    }

    @PostMapping("/api/orders/{orderId}/returns")
    @Transactional
    public ResponseEntity<?> request(@PathVariable Long orderId, @RequestBody ReturnCreate request, Authentication authentication) {
        Long userId = ((UserDetailsImpl) authentication.getPrincipal()).getId();
        var order = orders.findByIdAndUserIdForUpdate(orderId, userId).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        if (!"delivered".equalsIgnoreCase(order.getStatus()) || order.getCustomerReceivedAt() == null)
            return ResponseEntity.badRequest().body(Map.of("error", "Confirm receipt before requesting a return."));
        if (request == null || request.orderItemId() == null || request.quantity() == null || request.quantity() <= 0 || request.reason() == null || request.reason().isBlank() || request.reason().length() > 500)
            return ResponseEntity.badRequest().body(Map.of("error", "Item, positive quantity and reason are required."));
        OrderItem item = order.getItems().stream().filter(i -> i.getId().equals(request.orderItemId())).findFirst().orElse(null);
        if (item == null) return ResponseEntity.badRequest().body(Map.of("error", "Item does not belong to this order."));
        int alreadyRequested = returns.findByOrderItemId(item.getId()).stream()
                .filter(r -> !"rejected".equals(r.getStatus())).mapToInt(ReturnRequest::getQuantity).sum();
        if (alreadyRequested + request.quantity() > item.getQuantity())
            return ResponseEntity.badRequest().body(Map.of("error", "Return quantity exceeds the purchased quantity."));
        ReturnRequest row = new ReturnRequest();
        row.setOrderId(orderId);
        row.setUserId(userId);
        row.setOrderItemId(item.getId());
        row.setQuantity(request.quantity());
        row.setReason(request.reason().trim());
        row.setStatus("requested");
        row.setCreatedAt(LocalDateTime.now());
        return ResponseEntity.ok(returns.save(row));
    }

    @GetMapping("/api/admin/orders/{orderId}/returns")
    @PreAuthorize("hasAnyAuthority('admin','manager')")
    public ResponseEntity<?> adminList(@PathVariable Long orderId) {
        if (!orders.existsById(orderId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(returns.findByOrderIdOrderByCreatedAtAsc(orderId));
    }

    @PostMapping("/api/admin/returns/{returnId}/receive")
    @PreAuthorize("hasAnyAuthority('admin','manager')")
    @Transactional
    public ResponseEntity<?> receive(@PathVariable Long returnId) {
        ReturnRequest row = returns.findByIdForUpdate(returnId).orElse(null);
        if (row == null) return ResponseEntity.notFound().build();
        if (!"requested".equals(row.getStatus())) return ResponseEntity.badRequest().body(Map.of("error", "Return is not awaiting receipt."));
        row.setStatus("received");
        row.setReceivedAt(LocalDateTime.now());
        return ResponseEntity.ok(row);
    }

    @PostMapping("/api/admin/returns/{returnId}/inspect")
    @PreAuthorize("hasAnyAuthority('admin','manager')")
    @Transactional
    public ResponseEntity<?> inspect(@PathVariable Long returnId, @RequestBody Inspection request, Authentication authentication) {
        ReturnRequest row = returns.findByIdForUpdate(returnId).orElse(null);
        if (row == null) return ResponseEntity.notFound().build();
        if (!"received".equals(row.getStatus())) return ResponseEntity.badRequest().body(Map.of("error", "Return must be received first."));
        if (request == null || request.disposition() == null || !Set.of("restock", "discard").contains(request.disposition().toLowerCase()) || request.note() == null || request.note().isBlank())
            return ResponseEntity.badRequest().body(Map.of("error", "Disposition and inspection note are required."));
        row.setDisposition(request.disposition().toLowerCase());
        row.setStatus("inspected");
        if ("restock".equals(row.getDisposition())) {
            var order = orders.findDetailedById(row.getOrderId()).orElseThrow();
            OrderItem item = order.getItems().stream().filter(i -> i.getId().equals(row.getOrderItemId())).findFirst().orElseThrow();
            var product = products.findByIdForUpdate(item.getProduct().getId()).orElseThrow();
            int before = product.getStockQuantity();
            product.setStockQuantity(before + row.getQuantity());
            Long variantId = item.getVariant() == null ? null : item.getVariant().getId();
            if (variantId != null) {
                var variant = variants.findByIdForUpdate(variantId).orElseThrow();
                variant.setStockQuantity(variant.getStockQuantity() + row.getQuantity());
            }
            lots.receive(product.getId(), variantId, row.getQuantity(), null, LocalDateTime.now(), null, "RETURN");
            Long actor = authentication.getPrincipal() instanceof UserDetailsImpl u ? u.getId() : null;
            movements.record(product, "RETURN_RESTOCK", row.getQuantity(), before, product.getStockQuantity(), "RETURN", row.getId(), request.note().trim(), actor);
        }
        return ResponseEntity.ok(row);
    }
}
