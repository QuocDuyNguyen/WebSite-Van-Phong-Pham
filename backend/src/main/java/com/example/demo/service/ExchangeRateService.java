package com.example.demo.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;

@Service
public class ExchangeRateService {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper mapper;
    private final URI source;

    public ExchangeRateService(ObjectMapper mapper, @Value("${app.exchange-rate.url:https://open.er-api.com/v6/latest/USD}") String source) {
        this.mapper = mapper;
        this.source = URI.create(source);
    }

    public Quote currentUsdToVnd() {
        try {
            HttpRequest request = HttpRequest.newBuilder(source).timeout(Duration.ofSeconds(10)).GET().build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) throw new IllegalStateException("Exchange-rate service is unavailable.");
            JsonNode json = mapper.readTree(response.body());
            BigDecimal rate = json.path("rates").path("VND").decimalValue();
            long updated = json.path("time_last_update_unix").asLong();
            Instant updatedAt = Instant.ofEpochSecond(updated);
            if (!"success".equals(json.path("result").asText()) || !"USD".equals(json.path("base_code").asText())
                    || rate.signum() <= 0 || updated <= 0 || updatedAt.isBefore(Instant.now().minus(Duration.ofDays(2)))
                    || updatedAt.isAfter(Instant.now().plus(Duration.ofMinutes(5))))
                throw new IllegalStateException("Exchange rate is missing or outdated.");
            return new Quote(rate, updatedAt);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Exchange-rate request was interrupted.", exception);
        } catch (java.io.IOException exception) {
            throw new IllegalStateException("Exchange-rate service is unavailable.", exception);
        }
    }

    public record Quote(BigDecimal rate, Instant updatedAt) { }
}
