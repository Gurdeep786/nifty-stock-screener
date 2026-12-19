package com.nifty.screener.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    public static final long ACCESS_TOKEN_EXPIRY_MS = 10 * 60 * 1000L;   // 10 minutes
    public static final long REFRESH_TOKEN_EXPIRY_MS = 15 * 60 * 1000L;  // 15 minutes

    private final SecretKey signingKey;

    public JwtService(
            @Value("${app.jwt.secret:NiftyStockScreenerSuperSecretKeyForJwtSigning2026MustBeAtLeast32Bytes!}") String secret) {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateAccessToken(String username, String role) {
        return buildToken(username, role, "ACCESS", ACCESS_TOKEN_EXPIRY_MS);
    }

    public String generateRefreshToken(String username, String role) {
        return buildToken(username, role, "REFRESH", REFRESH_TOKEN_EXPIRY_MS);
    }

    private String buildToken(String username, String role, String tokenType, long ttlMs) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + ttlMs);
        return Jwts.builder()
                .subject(username)
                .claim("role", role)
                .claim("type", tokenType)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isValidToken(String token, String expectedType) {
        try {
            Claims claims = parseClaims(token);
            return expectedType.equals(claims.get("type", String.class))
                    && claims.getExpiration().after(new Date());
        } catch (Exception e) {
            return false;
        }
    }
}

