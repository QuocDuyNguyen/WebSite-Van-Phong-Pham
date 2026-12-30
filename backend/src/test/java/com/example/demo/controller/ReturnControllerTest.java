package com.example.demo.controller;

import com.example.demo.entity.Order;
import com.example.demo.entity.OrderItem;
import com.example.demo.entity.ReturnRequest;
import com.example.demo.repository.*;
import com.example.demo.security.UserDetailsImpl;
import com.example.demo.service.InventoryLotService;
import com.example.demo.service.InventoryMovementService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReturnControllerTest {
    @Mock OrderRepository orders;
    @Mock ReturnRequestRepository returns;
    @Mock ProductRepository products;
    @Mock ProductVariantRepository variants;
    @Mock InventoryLotService lots;
    @Mock InventoryMovementService movements;
    @Mock Authentication authentication;
    @Mock UserDetailsImpl user;
    @InjectMocks ReturnController controller;

    @Test
    void returnRequiresCustomerReceiptConfirmation() {
        when(authentication.getPrincipal()).thenReturn(user);
        when(user.getId()).thenReturn(1L);
        Order order = new Order(); order.setStatus("delivered");
        when(orders.findByIdAndUserIdForUpdate(2L, 1L)).thenReturn(Optional.of(order));
        var response = controller.request(2L, new ReturnController.ReturnCreate(3L, 1, "damaged"), authentication);
        assertEquals(400, response.getStatusCode().value());
        verifyNoInteractions(lots);
    }

    @Test
    void cannotRequestMoreThanPurchasedAcrossReturnRequests() {
        when(authentication.getPrincipal()).thenReturn(user);
        when(user.getId()).thenReturn(1L);
        Order order = new Order(); order.setStatus("delivered"); order.setCustomerReceivedAt(LocalDateTime.now());
        OrderItem item = new OrderItem(); item.setId(3L); item.setQuantity(2); order.setItems(List.of(item));
        ReturnRequest existing = new ReturnRequest(); existing.setQuantity(1); existing.setStatus("requested");
        when(orders.findByIdAndUserIdForUpdate(2L, 1L)).thenReturn(Optional.of(order));
        when(returns.findByOrderItemId(3L)).thenReturn(List.of(existing));
        var response = controller.request(2L, new ReturnController.ReturnCreate(3L, 2, "damaged"), authentication);
        assertEquals(400, response.getStatusCode().value());
        verify(returns, never()).save(any());
    }

    @Test
    void cannotInspectReturnBeforeItHasBeenReceived() {
        ReturnRequest row = new ReturnRequest(); row.setStatus("requested");
        when(returns.findByIdForUpdate(4L)).thenReturn(Optional.of(row));
        var response = controller.inspect(4L, new ReturnController.Inspection("restock", "good condition"), authentication);
        assertEquals(400, response.getStatusCode().value());
        verifyNoInteractions(lots);
    }
}
