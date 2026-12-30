package com.example.demo.service;

import com.example.demo.entity.*;
import com.example.demo.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryLotServiceTest {
    @Mock InventoryLotRepository lots;
    @Mock OrderLotAllocationRepository allocations;
    @Mock StockReservationRepository reservations;
    @InjectMocks InventoryLotService service;

    @Test
    void reservationAllocatesOldestLotFirstWithoutDecreasingPhysicalStock() {
        InventoryLot older = lot(1L, 5, LocalDateTime.now().minusDays(2));
        InventoryLot newer = lot(2L, 6, LocalDateTime.now().minusDays(1));
        when(lots.lockForProduct(10L, null)).thenReturn(List.of(newer, older));
        service.reserve(order(7), Duration.ofMinutes(15));
        assertEquals(5, older.getReservedQuantity());
        assertEquals(2, newer.getReservedQuantity());
        assertEquals(5, older.getRemainingQuantity());
        assertEquals(6, newer.getRemainingQuantity());
        verify(allocations, times(2)).save(any(OrderLotAllocation.class));
        verify(reservations).save(any(StockReservation.class));
    }

    @Test
    void releaseRestoresReservedUnitsToTheirOriginalLot() {
        InventoryLot lot = lot(1L, 5, LocalDateTime.now().minusDays(1));
        lot.setReservedQuantity(3);
        StockReservation reservation = new StockReservation(); reservation.setOrderItemId(20L); reservation.setStatus("HELD");
        OrderLotAllocation allocation = new OrderLotAllocation(); allocation.setLotId(1L); allocation.setQuantity(3); allocation.setStatus("HELD");
        when(reservations.findByOrderIdOrderByIdAsc(30L)).thenReturn(List.of(reservation));
        when(allocations.findByOrderItemIdOrderByIdAsc(20L)).thenReturn(List.of(allocation));
        when(lots.findByIdForUpdate(1L)).thenReturn(Optional.of(lot));
        assertTrue(service.release(order(3), "RELEASED"));
        assertEquals(0, lot.getReservedQuantity());
        assertEquals(5, lot.getRemainingQuantity());
        assertEquals("RELEASED", reservation.getStatus());
    }

    @Test
    void shippingConsumesPhysicalStockAndClearsReservation() {
        InventoryLot lot = lot(1L, 5, LocalDateTime.now().minusDays(1)); lot.setReservedQuantity(3);
        StockReservation reservation = new StockReservation(); reservation.setOrderItemId(20L); reservation.setStatus("HELD");
        OrderLotAllocation allocation = new OrderLotAllocation(); allocation.setLotId(1L); allocation.setQuantity(3); allocation.setStatus("HELD");
        when(reservations.findByOrderIdOrderByIdAsc(30L)).thenReturn(List.of(reservation));
        when(allocations.findByOrderItemIdOrderByIdAsc(20L)).thenReturn(List.of(allocation));
        when(lots.findByIdForUpdate(1L)).thenReturn(Optional.of(lot));
        service.ship(order(3));
        assertEquals(2, lot.getRemainingQuantity());
        assertEquals(0, lot.getReservedQuantity());
        assertEquals("COMMITTED", reservation.getStatus());
    }

    private InventoryLot lot(long id, int quantity, LocalDateTime received) {
        InventoryLot lot = new InventoryLot(); lot.setId(id); lot.setRemainingQuantity(quantity); lot.setReceivedAt(received); return lot;
    }
    private Order order(int quantity) {
        Product product = new Product(); product.setId(10L);
        OrderItem item = new OrderItem(); item.setId(20L); item.setProduct(product); item.setQuantity(quantity);
        Order order = new Order(); order.setId(30L); order.setItems(List.of(item)); return order;
    }
}
