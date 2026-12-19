package com.nifty.screener.repository;

import com.nifty.screener.models.AppOtp;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AppOtpRepository extends JpaRepository<AppOtp, Long> {
    Optional<AppOtp> findTopByEmailIgnoreCaseOrderByCreatedAtDesc(String email);
}

