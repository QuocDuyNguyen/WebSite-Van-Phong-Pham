package com.example.demo.service;

import org.springframework.stereotype.Service;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class LoginAttemptService {
    private static final int MAX_ATTEMPTS = 5;
    private static final long WINDOW_MS = 15 * 60 * 1000L;
    private final ConcurrentHashMap<String, Deque<Long>> failures = new ConcurrentHashMap<>();

    public boolean isBlocked(String email) {
        Deque<Long> attempts = failures.get(normalize(email));
        if (attempts == null) return false;
        synchronized (attempts) { purge(attempts); return attempts.size() >= MAX_ATTEMPTS; }
    }

    public int recordFailure(String email) {
        Deque<Long> attempts = failures.computeIfAbsent(normalize(email), key -> new ArrayDeque<>());
        synchronized (attempts) { purge(attempts); attempts.addLast(System.currentTimeMillis()); return attempts.size(); }
    }

    public void recordSuccess(String email) { failures.remove(normalize(email)); }

    private void purge(Deque<Long> attempts) {
        long cutoff = System.currentTimeMillis() - WINDOW_MS;
        while (!attempts.isEmpty() && attempts.peekFirst() < cutoff) attempts.removeFirst();
    }

    private String normalize(String email) { return email == null ? "" : email.trim().toLowerCase(); }
}
