package com.example.demo.service;

import com.example.demo.entity.Order;
import com.example.demo.entity.StockReservation;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.StockReservationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReservationExpiryJobTest {
    @Mock StockReservationRepository reservations;
    @Mock OrderRepository orders;
    @Mock OrderLifecycleService lifecycle;
    @InjectMocks ReservationExpiryJob job;

    @Test
    void expiredUnpaidOrderIsCancelledOnce() {
        Order order = new Order(); order.setStatus("pending"); order.setPaymentStatus("unpaid");
        StockReservation held = new StockReservation(); held.setStatus("HELD"); held.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        when(reservations.findExpiredOrderIds(any())).thenReturn(List.of(2L));
        when(orders.findByIdForUpdate(2L)).thenReturn(Optional.of(order));
        when(reservations.findByOrderIdOrderByIdAsc(2L)).thenReturn(List.of(held));
        job.expire();
        verify(lifecycle).cancel(order, true, null);
    }

    @Test
    void paidOrderIsNotCancelledByExpiryJob() {
        Order order = new Order(); order.setStatus("pending"); order.setPaymentStatus("paid");
        when(reservations.findExpiredOrderIds(any())).thenReturn(List.of(2L));
        when(orders.findByIdForUpdate(2L)).thenReturn(Optional.of(order));
        job.expire();
        verifyNoInteractions(lifecycle);
    }
}
