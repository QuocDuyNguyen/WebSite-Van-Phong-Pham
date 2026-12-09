package com.example.demo.repository;

import com.example.demo.entity.AccountToken;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.Optional;

public interface AccountTokenRepository extends JpaRepository<AccountToken, Long> {
    Optional<AccountToken> findByTokenHashAndPurposeAndConsumedAtIsNull(String tokenHash, String purpose);
    long countByUserIdAndPurposeAndCreatedAtAfter(Long userId, String purpose, LocalDateTime after);
}
