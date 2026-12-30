package com.example.demo.service;

import com.example.demo.entity.*;
import com.example.demo.repository.*;
import com.example.demo.controller.ReturnController;
import com.example.demo.security.UserDetailsImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:mysql://stilo-codex-test-mysql:3306/stilo_test?useSSL=false&allowPublicKeyRetrieval=true",
    "spring.datasource.username=root", "spring.datasource.password=${STILO_TEST_DB_PASSWORD:}",
    "spring.jpa.hibernate.ddl-auto=none", "spring.liquibase.enabled=false",
    "spring.security.oauth2.resourceserver.jwt.issuer-uri=",
    "spring.security.oauth2.resourceserver.jwt.jwk-set-uri=https://example.invalid/jwks"
})
@EnabledIfEnvironmentVariable(named = "STILO_MYSQL_INTEGRATION", matches = "true")
@Transactional
class InventoryMySqlIT {
    @Autowired ProductRepository products;
    @Autowired OrderRepository orders;
    @Autowired UserRepository users;
    @Autowired InventoryLotService inventory;
    @Autowired InventoryLotRepository lots;
    @Autowired StockReservationRepository reservations;
    @Autowired jakarta.persistence.EntityManager em;
    @Autowired ReturnController returnController;
    @Autowired ReturnRequestRepository returnRequests;
    @Autowired PaymentService payments;
    @Autowired PaymentTransactionRepository transactions;

    @Test
    void fifoReservationReleaseAndShipmentPersistWithMysql() {
        Product product = new Product(); product.setName("FIFO test product"); product.setDescription("test");
        product.setPrice(BigDecimal.TEN); product.setStockQuantity(11); product = products.saveAndFlush(product);
        InventoryLot older = inventory.receive(product.getId(), null, 5, BigDecimal.ONE, LocalDateTime.now().minusDays(2), null, "TEST");
        InventoryLot newer = inventory.receive(product.getId(), null, 6, BigDecimal.TEN, LocalDateTime.now().minusDays(1), null, "TEST");
        Order order = new Order(); order.setUser(users.findById(90001L).orElseThrow()); order.setStatus("pending");
        order.setPaymentMethod("cod"); order.setShippingAddress("test"); order.setTotalAmount(BigDecimal.TEN);
        OrderItem item = new OrderItem(); item.setProduct(product); item.setQuantity(7); item.setUnitPrice(BigDecimal.ONE); item.setOrder(order); order.getItems().add(item);
        order = orders.saveAndFlush(order);
        inventory.reserve(order, Duration.ofMinutes(15)); em.flush(); em.clear();
        assertEquals(5, lots.findById(older.getId()).orElseThrow().getReservedQuantity());
        assertEquals(2, lots.findById(newer.getId()).orElseThrow().getReservedQuantity());
        Order reloaded = orders.findById(order.getId()).orElseThrow();
        inventory.ship(reloaded); em.flush(); em.clear();
        assertEquals(0, lots.findById(older.getId()).orElseThrow().getRemainingQuantity());
        assertEquals(4, lots.findById(newer.getId()).orElseThrow().getRemainingQuantity());
        assertEquals("COMMITTED", reservations.findByOrderIdOrderByIdAsc(order.getId()).get(0).getStatus());
    }

    @Test
    void cancellationReleasesHeldLotsWithoutChangingPhysicalQuantity() {
        Product product = new Product(); product.setName("Release test"); product.setDescription("test"); product.setPrice(BigDecimal.ONE); product.setStockQuantity(5);
        product = products.saveAndFlush(product);
        InventoryLot lot = inventory.receive(product.getId(), null, 5, BigDecimal.ONE, LocalDateTime.now(), null, "TEST");
        Order order = new Order(); order.setUser(users.findById(90001L).orElseThrow()); order.setStatus("pending");
        order.setPaymentMethod("cod"); order.setShippingAddress("test"); order.setTotalAmount(BigDecimal.ONE);
        OrderItem item = new OrderItem(); item.setProduct(product); item.setQuantity(3); item.setUnitPrice(BigDecimal.ONE); item.setOrder(order); order.getItems().add(item);
        order = orders.saveAndFlush(order); inventory.reserve(order, Duration.ofMinutes(15));
        assertTrue(inventory.release(order, "RELEASED")); em.flush(); em.clear();
        InventoryLot restored = lots.findById(lot.getId()).orElseThrow();
        assertEquals(0, restored.getReservedQuantity()); assertEquals(5, restored.getRemainingQuantity());
        assertEquals("RELEASED", reservations.findByOrderIdOrderByIdAsc(order.getId()).get(0).getStatus());
    }

    @Test
    @org.springframework.security.test.context.support.WithMockUser(authorities = "admin")
    void inspectedReturnRestocksOnlyOnce() {
        Product product = new Product(); product.setName("Return test"); product.setDescription("test"); product.setPrice(BigDecimal.ONE); product.setStockQuantity(0);
        product = products.saveAndFlush(product);
        Order order = new Order(); order.setUser(users.findById(90001L).orElseThrow()); order.setStatus("delivered"); order.setCustomerReceivedAt(LocalDateTime.now());
        order.setPaymentMethod("cod"); order.setShippingAddress("test"); order.setTotalAmount(BigDecimal.ONE);
        OrderItem item = new OrderItem(); item.setProduct(product); item.setQuantity(1); item.setUnitPrice(BigDecimal.ONE); item.setOrder(order); order.getItems().add(item);
        order = orders.saveAndFlush(order);
        ReturnRequest request = new ReturnRequest(); request.setOrderId(order.getId()); request.setUserId(90001L); request.setOrderItemId(item.getId());
        request.setQuantity(1); request.setReason("test"); request.setStatus("requested"); request.setCreatedAt(LocalDateTime.now()); request = returnRequests.saveAndFlush(request);
        assertEquals(200, returnController.receive(request.getId()).getStatusCode().value());
        var actor = new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(new UserDetailsImpl(90001L, "buyer@example.test", "", "admin"), null);
        assertEquals(200, returnController.inspect(request.getId(), new ReturnController.Inspection("restock", "checked"), actor).getStatusCode().value());
        assertEquals(400, returnController.inspect(request.getId(), new ReturnController.Inspection("restock", "checked"), actor).getStatusCode().value());
        em.flush(); em.clear(); assertEquals(1, products.findById(product.getId()).orElseThrow().getStockQuantity());
    }

    @Test
    void latePaymentReleasesExpiredHoldAndMarksRefundPendingOnce() {
        Product product = new Product(); product.setName("Late payment test"); product.setDescription("test");
        product.setPrice(BigDecimal.TEN); product.setStockQuantity(5); product = products.saveAndFlush(product);
        InventoryLot lot = inventory.receive(product.getId(), null, 5, BigDecimal.ONE, LocalDateTime.now(), null, "TEST");
        Order order = new Order(); order.setUser(users.findById(90001L).orElseThrow()); order.setStatus("pending");
        order.setPaymentStatus("unpaid"); order.setPaymentMethod("sepay"); order.setShippingAddress("test"); order.setTotalAmount(new BigDecimal("20.00"));
        OrderItem item = new OrderItem(); item.setProduct(product); item.setQuantity(2); item.setUnitPrice(BigDecimal.TEN); item.setOrder(order);
        order.getItems().add(item); order = orders.saveAndFlush(order);
        product.setStockQuantity(3);
        inventory.reserve(order, Duration.ofMinutes(15));
        reservations.findByOrderIdOrderByIdAsc(order.getId()).get(0).setExpiresAt(LocalDateTime.now().minusMinutes(1));
        em.flush(); em.clear();
        payments.capture(order.getId(), "sepay", "late-txn", "sepay:late-txn", new BigDecimal("20.00"));
        em.flush(); em.clear();
        Order updated = orders.findById(order.getId()).orElseThrow();
        assertEquals("cancelled", updated.getStatus());
        assertEquals("refund_pending", updated.getPaymentStatus());
        assertEquals(5, products.findById(product.getId()).orElseThrow().getStockQuantity());
        assertEquals(0, lots.findById(lot.getId()).orElseThrow().getReservedQuantity());
        assertEquals(1, transactions.findByOrderIdOrderByCreatedAtAsc(order.getId()).size());
        payments.capture(order.getId(), "sepay", "late-txn", "sepay:late-txn", new BigDecimal("20.00"));
        assertEquals(1, transactions.findByOrderIdOrderByCreatedAtAsc(order.getId()).size());
        assertThrows(IllegalArgumentException.class, () -> payments.capture(updated.getId(), "sepay", "other-txn", "sepay:other-txn", new BigDecimal("20.00")));
        assertEquals(1, transactions.findByOrderIdOrderByCreatedAtAsc(order.getId()).size());
    }
}
