package com.example.demo.service;

import com.example.demo.entity.Order;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class SePayService {
    @Value("${SEPAY_MERCHANT_ID:}") private String merchant;
    @Value("${SEPAY_SECRET_KEY:}") private String secret;
    @Value("${SEPAY_ENVIRONMENT:sandbox}") private String environment;
    @Value("${app.frontend-url:http://localhost:5173}") private String frontend;

    public boolean isConfigured() {
        return !merchant.isBlank() && !secret.isBlank() && "sandbox".equalsIgnoreCase(environment);
    }

    public Map<String, Object> checkout(Order order) {
        if (!isConfigured()) throw new IllegalArgumentException("SePay sandbox is not configured.");
        if (!"sepay".equals(order.getPaymentMethod()) || !"pending".equals(order.getStatus()) || order.getAmountVnd() == null)
            throw new IllegalArgumentException("This order cannot be paid with SePay.");
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("merchant", merchant);
        fields.put("operation", "PURCHASE");
        fields.put("payment_method", "BANK_TRANSFER");
        fields.put("order_amount", order.getAmountVnd().toPlainString());
        fields.put("currency", "VND");
        fields.put("order_invoice_number", "STILO-" + order.getId());
        fields.put("order_description", "Stilo order " + order.getId());
        fields.put("customer_id", "STILO-USER-" + order.getUser().getId());
        String url = frontend.replaceAll("/$", "") + "/orders/" + order.getId();
        fields.put("success_url", url + "?payment=success");
        fields.put("error_url", url + "?payment=error");
        fields.put("cancel_url", url + "?payment=cancel");
        try {
            String signed = fields.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue()).collect(java.util.stream.Collectors.joining(","));
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            fields.put("signature", Base64.getEncoder().encodeToString(mac.doFinal(signed.getBytes(StandardCharsets.UTF_8))));
            return Map.of("action", "https://pay-sandbox.sepay.vn/v1/checkout/init", "fields", fields);
        } catch (java.security.GeneralSecurityException exception) {
            throw new IllegalStateException("Unable to prepare SePay checkout.", exception);
        }
    }

    public boolean acceptsSecret(String supplied) {
        return isConfigured() && supplied != null && java.security.MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8), supplied.getBytes(StandardCharsets.UTF_8));
    }
}
