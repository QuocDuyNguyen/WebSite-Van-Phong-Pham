package com.example.demo.service;

import org.springframework.stereotype.Service;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SecurityRateLimitService {
    private final ConcurrentHashMap<String, Deque<Long>> requests = new ConcurrentHashMap<>();

    public boolean allow(String key, int maxRequests, long windowMillis) {
        Deque<Long> times = requests.computeIfAbsent(key == null ? "unknown" : key, ignored -> new ArrayDeque<>());
        synchronized (times) {
            long cutoff = System.currentTimeMillis() - windowMillis;
            while (!times.isEmpty() && times.peekFirst() < cutoff) times.removeFirst();
            if (times.size() >= maxRequests) return false;
            times.addLast(System.currentTimeMillis());
            return true;
        }
    }
}
