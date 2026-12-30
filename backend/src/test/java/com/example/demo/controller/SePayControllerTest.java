package com.example.demo.controller;

import com.example.demo.entity.Order;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.StockReservationRepository;
import com.example.demo.service.PaymentService;
import com.example.demo.service.SePayService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.math.BigDecimal;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SePayControllerTest {
    @Mock OrderRepository orders;
    @Mock SePayService sepay;
    @Mock PaymentService payments;
    @Mock StockReservationRepository reservations;
    @InjectMocks SePayController controller;
    ObjectMapper mapper = new ObjectMapper();

    private com.fasterxml.jackson.databind.JsonNode body(String amount) throws Exception {
        return mapper.readTree("{\"notification_type\":\"ORDER_PAID\",\"order\":{\"order_invoice_number\":\"STILO-12\",\"order_status\":\"CAPTURED\",\"order_currency\":\"VND\",\"order_amount\":\"" + amount + "\"},\"transaction\":{\"transaction_id\":\"tx12\",\"transaction_status\":\"APPROVED\",\"transaction_type\":\"PAYMENT\",\"transaction_currency\":\"VND\",\"transaction_amount\":\"" + amount + "\"}}");
    }

    @Test
    void rejectsWrongSecretBeforeLookingUpOrder() throws Exception {
        when(sepay.acceptsSecret("wrong")).thenReturn(false);
        assertEquals(401, controller.ipn("wrong", body("250000")).getStatusCode().value());
        verifyNoInteractions(orders, payments);
    }

    @Test
    void rejectsAmountThatDiffersFromSavedVnd() throws Exception {
        Order order = new Order(); order.setAmountVnd(new BigDecimal("250000"));
        when(sepay.acceptsSecret("valid")).thenReturn(true);
        when(orders.findByIdForUpdate(12L)).thenReturn(Optional.of(order));
        assertEquals(400, controller.ipn("valid", body("1")).getStatusCode().value());
        verifyNoInteractions(payments);
    }

    @Test
    void recordsVerifiedPaymentUsingSavedUsdAmount() throws Exception {
        Order order = new Order(); order.setAmountVnd(new BigDecimal("250000")); order.setTotalAmount(BigDecimal.TEN);
        when(sepay.acceptsSecret("valid")).thenReturn(true);
        when(orders.findByIdForUpdate(12L)).thenReturn(Optional.of(order));
        assertEquals(200, controller.ipn("valid", body("250000")).getStatusCode().value());
        verify(payments).capture(12L, "sepay", "tx12", "sepay:tx12", BigDecimal.TEN);
    }
}
