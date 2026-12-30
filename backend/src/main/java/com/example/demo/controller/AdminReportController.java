package com.example.demo.controller;

import com.example.demo.repository.OrderItemRepository;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TreeMap;

@RestController
@RequestMapping("/api/admin/reports")
@PreAuthorize("hasAuthority('admin')")
@RequiredArgsConstructor
public class AdminReportController {
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final PaymentTransactionRepository paymentTransactions;

    @GetMapping
    public Map<String, Object> summary(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if (to.isBefore(from) || from.plusYears(2).isBefore(to)) throw new IllegalArgumentException("Date range must be valid and no longer than two years.");
        var fromDate = from.atStartOfDay();
        var toDate = to.plusDays(1).atTime(LocalTime.MIDNIGHT);
        var bestSellers = orderItemRepository.findBestSellersBetween(fromDate, toDate).stream().limit(10).map(row -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("product_id", row[0]); item.put("product_name", row[1]); item.put("units_sold", row[2]); item.put("sales", row[3]);
            return item;
        }).toList();
        Map<LocalDate, java.math.BigDecimal> dailyRevenue = new TreeMap<>();
        Map<LocalDate, java.util.Set<Long>> dailyPaidOrders = new TreeMap<>();
        java.util.Set<Long> paidOrders = new java.util.HashSet<>();
        java.math.BigDecimal revenue = java.math.BigDecimal.ZERO;
        for (var transaction : paymentTransactions.findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(fromDate, toDate)) {
            if (!"CAPTURE".equals(transaction.getKind()) && !"REFUND".equals(transaction.getKind())) continue;
            java.math.BigDecimal delta = "REFUND".equals(transaction.getKind()) ? transaction.getAmount().negate() : transaction.getAmount();
            revenue = revenue.add(delta);
            dailyRevenue.merge(transaction.getCreatedAt().toLocalDate(), delta, java.math.BigDecimal::add);
            if ("CAPTURE".equals(transaction.getKind())) {
                paidOrders.add(transaction.getOrderId());
                dailyPaidOrders.computeIfAbsent(transaction.getCreatedAt().toLocalDate(), ignored -> new java.util.HashSet<>()).add(transaction.getOrderId());
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("from", from); result.put("to", to);
        result.put("revenue", revenue);
        result.put("successful_orders", paidOrders.size());
        result.put("average_order_value", paidOrders.isEmpty() ? java.math.BigDecimal.ZERO : revenue.divide(java.math.BigDecimal.valueOf(paidOrders.size()), 2, java.math.RoundingMode.HALF_UP));
        result.put("best_sellers", bestSellers);
        result.put("daily_revenue", dailyRevenue);
        Map<LocalDate, Integer> dailyOrderCounts = new TreeMap<>();
        dailyPaidOrders.forEach((date, ids) -> dailyOrderCounts.put(date, ids.size()));
        result.put("daily_paid_orders", dailyOrderCounts);
        result.put("revenue_basis", "captured payments minus recorded refunds");
        return result;
    }
}
