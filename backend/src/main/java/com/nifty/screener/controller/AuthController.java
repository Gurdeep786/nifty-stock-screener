package com.nifty.screener.controller;

import com.nifty.screener.service.AuthService;
import com.nifty.screener.service.CaptchaService;
import com.nifty.screener.service.LiveMarketNewsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final CaptchaService captchaService;
    private final LiveMarketNewsService liveMarketNewsService;

    public record RegisterRequest(String firstName, String lastName, String email, String mobile,
                                  String captchaId, String captchaCode) {}

    public record LoginRequest(String username, String password) {}

    public record RefreshRequest(String refreshToken) {}

    public record ForgotPasswordRequest(String email) {}

    public record ResetPasswordRequest(String email, String otp, String newPassword) {}

    public record ChangePasswordRequest(String currentPassword, String newPassword) {}

    @GetMapping("/captcha")
    public ResponseEntity<CaptchaService.CaptchaChallenge> getCaptcha() {
        return ResponseEntity.ok(captchaService.generateCaptcha());
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest req) {
        try {
            var user = authService.register(
                    req.firstName(), req.lastName(), req.email(), req.mobile(), req.captchaId(), req.captchaCode()
            );
            return ResponseEntity.ok(Map.of(
                    "message", "Registration successful! Username and temporary password have been sent to your email.",
                    "user", user
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {
        try {
            return ResponseEntity.ok(authService.login(req.username(), req.password()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(401).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(@RequestBody RefreshRequest req) {
        try {
            return ResponseEntity.ok(authService.refresh(req.refreshToken()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(401).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody ForgotPasswordRequest req) {
        try {
            authService.sendForgotPasswordOtp(req.email());
            return ResponseEntity.ok(Map.of("message", "OTP sent to your registered email address."));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetPasswordRequest req) {
        try {
            authService.resetPasswordWithOtp(req.email(), req.otp(), req.newPassword());
            return ResponseEntity.ok(Map.of("message", "Password reset successful. You can now login."));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unauthorized"));
        }
        return ResponseEntity.ok(authService.getProfile(authentication.getName()));
    }

    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(Authentication authentication, @RequestBody ChangePasswordRequest req) {
        if (authentication == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Unauthorized"));
        }
        try {
            authService.changePassword(authentication.getName(), req.currentPassword(), req.newPassword());
            return ResponseEntity.ok(Map.of("message", "Password updated successfully."));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/ping")
    public ResponseEntity<Map<String, String>> ping() {
        return ResponseEntity.ok(Map.of("status", "ok"));
    }

    @GetMapping("/top-news")
    public ResponseEntity<List<LiveMarketNewsService.NewsHeadline>> getTopIndianStockNews(
            @RequestParam(defaultValue = "false") boolean refresh
    ) {
        return ResponseEntity.ok(liveMarketNewsService.fetchTop5LiveNews(refresh));
    }
}

