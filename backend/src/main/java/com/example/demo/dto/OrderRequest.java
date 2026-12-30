package com.example.demo.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import java.math.BigDecimal;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

@Data
public class OrderRequest {
    @JsonProperty("shipping_address")
    @NotBlank
    @Size(max = 1000)
    private String shippingAddress;

    @JsonProperty("payment_method")
    @NotBlank
    @Pattern(regexp = "(?i)^(cod|sepay)$", message = "Payment method must be COD or SePay.")
    private String paymentMethod;

    @JsonProperty("payment_expiry")
    private String paymentExpiry;

    @JsonProperty("total_amount")
    private BigDecimal totalAmount;

    @JsonProperty("coupon_code")
    @Size(max = 50)
    private String couponCode;

    @NotEmpty
    @Size(max = 100)
    @Valid
    private List<OrderItemRequest> items;

    @Data
    public static class OrderItemRequest {
        @JsonProperty("product_id")
        @NotNull
        @Positive
        private Long productId;

        @JsonProperty("variant_id")
        @Positive
        private Long variantId;

        @NotNull
        @Min(1)
        @jakarta.validation.constraints.Max(100)
        private Integer quantity;

        @JsonProperty("unit_price")
        private BigDecimal unitPrice;
    }
}
