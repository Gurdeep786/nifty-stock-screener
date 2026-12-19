package com.nifty.screener.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class EmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:noreply@niftyscreener.local}")
    private String fromAddress;

    public void sendRegistrationCredentials(String toEmail, String firstName, String username, String rawPassword) {
        String subject = "NIFTY Screener - Your Account Credentials";
        String body = String.format(
                "Hello %s,%n%nYour NIFTY Screener account has been created.%n%nUsername: %s%nTemporary Password: %s%n%nPlease login and change your password from your Profile section.%n",
                firstName, username, rawPassword
        );
        sendEmail(toEmail, subject, body, "REGISTRATION");
    }

    public void sendPasswordResetOtp(String toEmail, String firstName, String otp) {
        String subject = "NIFTY Screener - Password Reset OTP";
        String body = String.format(
                "Hello %s,%n%nYour OTP for resetting your password is: %s%nThis OTP is valid for 5 minutes.%n",
                firstName, otp
        );
        sendEmail(toEmail, subject, body, "OTP");
    }

    private void sendEmail(String to, String subject, String body, String type) {
        if (mailSender == null) {
            log.warn("[MAIL-DEV-FALLBACK] ({}) JavaMailSender not configured. To: {}, Subject: {}\n{}", type, to, subject, body);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            if (fromAddress != null && !fromAddress.isBlank()) {
                message.setFrom(fromAddress.trim());
            }
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            log.info("Sent {} email to {}", type, to);
        } catch (Exception ex) {
            log.warn("[MAIL-DEV-FALLBACK] ({}) Failed to send SMTP email to {}: {}. Content:\n{}", type, to, ex.getMessage(), body);
        }
    }
}

