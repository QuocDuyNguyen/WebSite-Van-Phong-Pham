package com.example.demo.controller;

import com.example.demo.repository.OrderItemRepository;
import com.example.demo.repository.OrderRepository;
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
        for (var order : orderRepository.findSuccessfulBetween(fromDate, toDate))
            dailyRevenue.merge(order.getCreatedAt().toLocalDate(), order.getTotalAmount(), java.math.BigDecimal::add);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("from", from); result.put("to", to);
        result.put("revenue", orderRepository.sumSuccessfulBetween(fromDate, toDate));
        result.put("successful_orders", orderRepository.countSuccessfulBetween(fromDate, toDate));
        result.put("average_order_value", orderRepository.averageSuccessfulBetween(fromDate, toDate));
        result.put("best_sellers", bestSellers);
        result.put("daily_revenue", dailyRevenue);
        result.put("revenue_statuses", java.util.List.of("paid", "shipped", "delivered"));
        return result;
    }
}
