package com.example.demo.controller;

import com.example.demo.entity.Order;
import com.example.demo.entity.OrderItem;
import com.example.demo.entity.Product;
import com.example.demo.entity.ProductReview;
import com.example.demo.entity.User;
import com.example.demo.repository.OrderRepository;
import com.example.demo.repository.ProductRepository;
import com.example.demo.repository.ProductReviewRepository;
import com.example.demo.repository.UserRepository;
import com.example.demo.security.UserDetailsImpl;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
@CrossOrigin(origins = "*", maxAge = 3600)
@RequiredArgsConstructor
public class ProductReviewController {
    private final ProductReviewRepository reviewRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    @GetMapping("/product/{productId}")
    @Transactional(readOnly = true)
    public ResponseEntity<List<ReviewResponse>> getProductReviews(@PathVariable Long productId) {
        if (!productRepository.existsById(productId)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(reviewRepository.findByProductIdOrderByCreatedAtDesc(productId).stream().map(ReviewResponse::new).toList());
    }

    @GetMapping("/order/{orderId}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> getOrderReviews(@PathVariable Long orderId, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        Order order = orderRepository.findByIdAndUserId(orderId, userDetails.getId()).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(reviewRepository.findByOrderIdOrderByCreatedAtDesc(orderId).stream().map(ReviewResponse::new).toList());
    }

    @PostMapping("/order/{orderId}")
    @Transactional
    public ResponseEntity<?> createOrderReview(@PathVariable Long orderId, @RequestBody ReviewRequest request, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        Order order = orderRepository.findByIdAndUserIdForUpdate(orderId, userDetails.getId()).orElse(null);
        if (order == null) return ResponseEntity.notFound().build();
        if (order.getCustomerReceivedAt() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Confirm that you received the order before writing a review."));
        }
        if (request == null || request.getProductId() == null || request.getRating() == null || request.getRating() < 1 || request.getRating() > 5) {
            return ResponseEntity.badRequest().body(Map.of("error", "A product and a rating from 1 to 5 are required."));
        }
        boolean belongsToOrder = order.getItems().stream().map(OrderItem::getProduct)
                .anyMatch(product -> product != null && product.getId().equals(request.getProductId()));
        if (!belongsToOrder) return ResponseEntity.badRequest().body(Map.of("error", "This product was not part of the order."));
        if (reviewRepository.existsByUserIdAndProductId(userDetails.getId(), request.getProductId())) {
            return ResponseEntity.status(409).body(Map.of("error", "You have already reviewed this product."));
        }
        String comment = request.getComment() == null ? "" : request.getComment().trim();
        if (comment.length() > 2000) return ResponseEntity.badRequest().body(Map.of("error", "Review must not exceed 2000 characters."));
        User user = userRepository.findById(userDetails.getId()).orElse(null);
        Product product = productRepository.findByIdForUpdate(request.getProductId()).orElse(null);
        if (user == null || product == null) return ResponseEntity.notFound().build();

        ProductReview review = new ProductReview();
        review.setOrderId(orderId);
        review.setProductId(product.getId());
        review.setUserId(user.getId());
        review.setReviewerName(user.getFullName());
        review.setRating(request.getRating());
        review.setComment(comment);
        reviewRepository.saveAndFlush(review);

        Double averageRating = reviewRepository.findAverageRatingByProductId(product.getId());
        if (averageRating != null) {
            product.setRating(BigDecimal.valueOf(averageRating).setScale(1, RoundingMode.HALF_UP));
            productRepository.save(product);
        }
        return ResponseEntity.ok(new ReviewResponse(review));
    }

    @Data
    public static class ReviewRequest {
        private Long productId;
        private Integer rating;
        private String comment;
    }

    @Data
    public static class ReviewResponse {
        private Long id;
        private Long orderId;
        private Long productId;
        private String reviewerName;
        private Integer rating;
        private String comment;
        private LocalDateTime createdAt;

        public ReviewResponse(ProductReview review) {
            id = review.getId();
            orderId = review.getOrderId();
            productId = review.getProductId();
            reviewerName = review.getReviewerName();
            rating = review.getRating();
            comment = review.getComment();
            createdAt = review.getCreatedAt();
        }
    }
}
