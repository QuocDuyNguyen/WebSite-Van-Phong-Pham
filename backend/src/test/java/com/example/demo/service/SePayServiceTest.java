package com.example.demo.service;

import com.example.demo.entity.Order;
import com.example.demo.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SePayServiceTest {
    @Test
    void signsSandboxCheckoutUsingDocumentedFieldOrder() {
        SePayService service = new SePayService();
        ReflectionTestUtils.setField(service, "merchant", "DEMO_TEST");
        ReflectionTestUtils.setField(service, "secret", "demo-test-only");
        ReflectionTestUtils.setField(service, "environment", "sandbox");
        ReflectionTestUtils.setField(service, "frontend", "http://localhost:15173");
        User user = new User(); user.setId(90001L);
        Order order = new Order(); order.setId(90018L); order.setUser(user);
        order.setStatus("pending"); order.setPaymentMethod("sepay"); order.setAmountVnd(new BigDecimal("271221"));

        Map<String, Object> checkout = service.checkout(order);
        assertEquals("https://pay-sandbox.sepay.vn/v1/checkout/init", checkout.get("action"));
        @SuppressWarnings("unchecked") Map<String, String> fields = (Map<String, String>) checkout.get("fields");
        assertEquals("271221", fields.get("order_amount"));
        assertEquals("VND", fields.get("currency"));
        assertEquals("STILO-90018", fields.get("order_invoice_number"));
        assertEquals("0/LpZVko5lu52GpNqIXM16ptH2U6kZ6GQJFYbfNFONk=", fields.get("signature"));
    }

    @Test
    void refusesProductionWithSandboxOnlyConfiguration() {
        SePayService service = new SePayService();
        ReflectionTestUtils.setField(service, "merchant", "DEMO_TEST");
        ReflectionTestUtils.setField(service, "secret", "demo-test-only");
        ReflectionTestUtils.setField(service, "environment", "production");
        assertFalse(service.isConfigured());
    }
}
