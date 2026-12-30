package com.example.demo.repository;

import com.example.demo.entity.OrderLotAllocation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface OrderLotAllocationRepository extends JpaRepository<OrderLotAllocation, Long> {
    List<OrderLotAllocation> findByOrderItemIdOrderByIdAsc(Long orderItemId);
}
