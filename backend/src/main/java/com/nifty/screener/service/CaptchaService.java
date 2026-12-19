package com.nifty.screener.service;

import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CaptchaService {

    private static final String CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int CODE_LENGTH = 6;
    private static final long TTL_SECONDS = 300; // 5 minutes

    private final SecureRandom random = new SecureRandom();
    private final Map<String, CaptchaEntry> store = new ConcurrentHashMap<>();

    public record CaptchaChallenge(String captchaId, String imageBase64) {}

    private record CaptchaEntry(String code, Instant expiresAt) {}

    public CaptchaChallenge generateCaptcha() {
        StringBuilder code = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            code.append(CHARS.charAt(random.nextInt(CHARS.length())));
        }

        String captchaId = UUID.randomUUID().toString();
        store.put(captchaId, new CaptchaEntry(code.toString(), Instant.now().plusSeconds(TTL_SECONDS)));
        String imageBase64 = renderImageBase64(code.toString());
        return new CaptchaChallenge(captchaId, imageBase64);
    }

    public boolean verifyAndConsume(String captchaId, String userInput) {
        if (captchaId == null || userInput == null) {
            return false;
        }
        CaptchaEntry entry = store.remove(captchaId);
        if (entry == null || entry.expiresAt().isBefore(Instant.now())) {
            return false;
        }
        return entry.code().equalsIgnoreCase(userInput.trim());
    }

    private String renderImageBase64(String text) {
        int width = 180;
        int height = 54;
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();

        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(new Color(18, 24, 38));
        g.fillRect(0, 0, width, height);

        // Noise lines
        for (int i = 0; i < 10; i++) {
            g.setColor(new Color(50 + random.nextInt(120), 80 + random.nextInt(120), 140 + random.nextInt(100)));
            g.drawLine(random.nextInt(width), random.nextInt(height), random.nextInt(width), random.nextInt(height));
        }

        // Captcha characters
        g.setFont(new Font("SansSerif", Font.BOLD, 28));
        for (int i = 0; i < text.length(); i++) {
            g.setColor(new Color(180 + random.nextInt(75), 210 + random.nextInt(45), 255));
            double angle = (random.nextDouble() - 0.5) * 0.35;
            int x = 18 + i * 25;
            int y = 36 + random.nextInt(6) - 3;
            g.rotate(angle, x, y);
            g.drawString(String.valueOf(text.charAt(i)), x, y);
            g.rotate(-angle, x, y);
        }

        // Noise dots
        for (int i = 0; i < 45; i++) {
            g.setColor(new Color(random.nextInt(255), random.nextInt(255), random.nextInt(255)));
            g.fillRect(random.nextInt(width), random.nextInt(height), 2, 2);
        }

        g.dispose();
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", baos);
            return "data:image/png;base64," + Base64.getEncoder().encodeToString(baos.toByteArray());
        } catch (Exception e) {
            throw new IllegalStateException("Failed to render captcha image", e);
        }
    }
}

