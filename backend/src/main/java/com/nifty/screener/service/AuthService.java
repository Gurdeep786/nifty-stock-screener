package com.nifty.screener.service;

import com.nifty.screener.models.AppOtp;
import com.nifty.screener.models.AppRole;
import com.nifty.screener.models.AppUser;
import com.nifty.screener.repository.AppOtpRepository;
import com.nifty.screener.repository.AppRoleRepository;
import com.nifty.screener.repository.AppUserRepository;
import com.nifty.screener.security.JwtService;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    // Minimum length 5, at least 1 uppercase, 1 digit, 1 special character
    private static final Pattern PASSWORD_POLICY = Pattern.compile("^(?=.*[A-Z])(?=.*\\d)(?=.*[^a-zA-Z0-9]).{5,}$");
    private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String SPECIAL = "@#$%!&*";

    private final AppUserRepository userRepository;
    private final AppRoleRepository roleRepository;
    private final AppOtpRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final CaptchaService captchaService;
    private final EmailService emailService;

    private final SecureRandom random = new SecureRandom();

    public record UserProfileDto(String username, String firstName, String lastName, String email, String mobile, String role) {}

    public record AuthTokensDto(
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            long refreshExpiresInSeconds,
            UserProfileDto user
    ) {}

    @PostConstruct
    public void seedDefaultAdmin() {
        AppRole adminRole = roleRepository.findByName("ADMIN")
                .orElseGet(() -> roleRepository.save(AppRole.builder().name("ADMIN").build()));
        roleRepository.findByName("USER")
                .orElseGet(() -> roleRepository.save(AppRole.builder().name("USER").build()));

        if (!userRepository.existsByUsernameIgnoreCase("admin")) {
            AppUser admin = AppUser.builder()
                    .username("admin")
                    .firstName("System")
                    .lastName("Admin")
                    .email("admin@niftyscreener.local")
                    .mobile("9999999999")
                    .password(passwordEncoder.encode("Admin@123"))
                    .role(adminRole)
                    .enabled(true)
                    .build();
            userRepository.save(admin);
            log.info("Seeded default ADMIN user (username: admin)");
        }
    }

    public UserProfileDto register(String firstName, String lastName, String email, String mobile,
                                   String captchaId, String captchaCode) {
        if (!captchaService.verifyAndConsume(captchaId, captchaCode)) {
            throw new IllegalArgumentException("Invalid or expired captcha. Please try again.");
        }
        if (firstName == null || firstName.isBlank() || lastName == null || lastName.isBlank()) {
            throw new IllegalArgumentException("First name and last name are required.");
        }
        if (email == null || !email.contains("@")) {
            throw new IllegalArgumentException("Valid email is required.");
        }
        if (mobile == null || mobile.trim().length() < 10) {
            throw new IllegalArgumentException("Valid mobile number is required.");
        }
        if (userRepository.existsByEmailIgnoreCase(email.trim())) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        String username = generateUniqueUsername(firstName.trim(), lastName.trim());
        String rawPassword = generateCompliantPassword();
        AppRole userRole = roleRepository.findByName("USER")
                .orElseGet(() -> roleRepository.save(AppRole.builder().name("USER").build()));

        AppUser user = AppUser.builder()
                .username(username)
                .firstName(firstName.trim())
                .lastName(lastName.trim())
                .email(email.trim().toLowerCase())
                .mobile(mobile.trim())
                .password(passwordEncoder.encode(rawPassword))
                .role(userRole)
                .enabled(true)
                .build();

        userRepository.save(user);
        emailService.sendRegistrationCredentials(user.getEmail(), user.getFirstName(), username, rawPassword);
        return toProfile(user);
    }

    public AuthTokensDto login(String usernameOrEmail, String rawPassword) {
        if (usernameOrEmail == null || rawPassword == null) {
            throw new IllegalArgumentException("Username and password are required.");
        }
        AppUser user = userRepository.findByUsernameIgnoreCase(usernameOrEmail.trim())
                .or(() -> userRepository.findByEmailIgnoreCase(usernameOrEmail.trim()))
                .orElseThrow(() -> new IllegalArgumentException("Invalid username or password."));

        if (!user.isEnabled() || !passwordEncoder.matches(rawPassword, user.getPassword())) {
            throw new IllegalArgumentException("Invalid username or password.");
        }

        return issueTokens(user);
    }

    public AuthTokensDto refresh(String refreshToken) {
        if (refreshToken == null || !jwtService.isValidToken(refreshToken, "REFRESH")) {
            throw new IllegalArgumentException("Invalid or expired refresh token. Please login again.");
        }
        String username = jwtService.parseClaims(refreshToken).getSubject();
        AppUser user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        return issueTokens(user);
    }

    public void sendForgotPasswordOtp(String email) {
        AppUser user = userRepository.findByEmailIgnoreCase(email == null ? "" : email.trim())
                .orElseThrow(() -> new IllegalArgumentException("No account found with this email."));

        String otp = String.format("%06d", random.nextInt(1_000_000));
        AppOtp otpEntity = AppOtp.builder()
                .email(user.getEmail().toLowerCase())
                .otp(otp)
                .expiresAt(Instant.now().plusSeconds(300)) // 5 minutes
                .attempts(0)
                .invalidated(false)
                .build();
        otpRepository.save(otpEntity);
        emailService.sendPasswordResetOtp(user.getEmail(), user.getFirstName(), otp);
    }

    public void resetPasswordWithOtp(String email, String otp, String newPassword) {
        if (email == null || otp == null || otp.isBlank()) {
            throw new IllegalArgumentException("Email and OTP are required.");
        }
        String normalizedEmail = email.trim().toLowerCase();
        AppOtp entry = otpRepository.findTopByEmailIgnoreCaseOrderByCreatedAtDesc(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("No OTP found. Please request a new OTP."));

        if (entry.isInvalidated() || entry.getExpiresAt().isBefore(Instant.now())) {
            entry.setInvalidated(true);
            otpRepository.save(entry);
            throw new IllegalArgumentException("OTP is invalid or expired. Please request a new OTP.");
        }

        if (!entry.getOtp().equals(otp.trim())) {
            int attempts = entry.getAttempts() + 1;
            entry.setAttempts(attempts);
            if (attempts >= 3) {
                entry.setInvalidated(true);
                otpRepository.save(entry);
                throw new IllegalArgumentException("Maximum 3 OTP attempts exceeded. OTP is now invalid.");
            }
            otpRepository.save(entry);
            throw new IllegalArgumentException("Invalid OTP. Remaining attempts: " + (3 - attempts));
        }

        validatePasswordPolicy(newPassword);

        AppUser user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        entry.setInvalidated(true);
        otpRepository.save(entry);
    }

    public void changePassword(String username, String currentPassword, String newPassword) {
        AppUser user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect.");
        }
        validatePasswordPolicy(newPassword);
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    public UserProfileDto getProfile(String username) {
        AppUser user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        return toProfile(user);
    }

    public void validatePasswordPolicy(String password) {
        if (password == null || !PASSWORD_POLICY.matcher(password).matches()) {
            throw new IllegalArgumentException(
                    "Password must be at least 5 characters and include 1 uppercase letter, 1 number, and 1 special character."
            );
        }
    }

    private AuthTokensDto issueTokens(AppUser user) {
        String roleName = user.getRole().getName();
        String access = jwtService.generateAccessToken(user.getUsername(), roleName);
        String refresh = jwtService.generateRefreshToken(user.getUsername(), roleName);
        return new AuthTokensDto(
                access,
                refresh,
                JwtService.ACCESS_TOKEN_EXPIRY_MS / 1000,
                JwtService.REFRESH_TOKEN_EXPIRY_MS / 1000,
                toProfile(user)
        );
    }

    private UserProfileDto toProfile(AppUser user) {
        return new UserProfileDto(
                user.getUsername(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getMobile(),
                user.getRole().getName()
        );
    }

    private String generateUniqueUsername(String firstName, String lastName) {
        String base = (firstName.replaceAll("[^a-zA-Z0-9]", "") + "." + lastName.replaceAll("[^a-zA-Z0-9]", ""))
                .toLowerCase();
        if (base.length() < 3) {
            base = "user";
        }
        String candidate = base;
        int suffix = 100 + random.nextInt(900);
        while (userRepository.existsByUsernameIgnoreCase(candidate)) {
            candidate = base + suffix++;
        }
        return candidate;
    }

    private String generateCompliantPassword() {
        StringBuilder sb = new StringBuilder();
        sb.append(UPPER.charAt(random.nextInt(UPPER.length())));
        sb.append(LOWER.charAt(random.nextInt(LOWER.length())));
        sb.append(LOWER.charAt(random.nextInt(LOWER.length())));
        sb.append(DIGITS.charAt(random.nextInt(DIGITS.length())));
        sb.append(SPECIAL.charAt(random.nextInt(SPECIAL.length())));
        sb.append(UPPER.charAt(random.nextInt(UPPER.length())));
        sb.append(DIGITS.charAt(random.nextInt(DIGITS.length())));
        sb.append(LOWER.charAt(random.nextInt(LOWER.length())));
        return sb.toString();
    }
}

