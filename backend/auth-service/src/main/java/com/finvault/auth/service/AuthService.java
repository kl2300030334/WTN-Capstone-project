package com.finvault.auth.service;

import com.finvault.auth.dto.AuthDtos.*;
import com.finvault.auth.entity.User;
import com.finvault.auth.repository.UserRepository;
import io.jsonwebtoken.Claims;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final String TOPIC_USER_REGISTERED = "user-registered";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final RestTemplate restTemplate;
    private final String customerServiceUrl;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            KafkaTemplate<String, Object> kafkaTemplate,
            RestTemplate restTemplate,
            @Value("${services.customer-url}") String customerServiceUrl) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.kafkaTemplate = kafkaTemplate;
        this.restTemplate = restTemplate;
        this.customerServiceUrl = customerServiceUrl;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String normalizedEmail = req.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }

        User user = new User(
                req.getFullName().trim(),
                normalizedEmail,
                req.getPhone().trim(),
                passwordEncoder.encode(req.getPassword()),
                User.Role.CUSTOMER
        );
        user = userRepository.save(user);

        syncCustomerProfile(user, req.getAddress());
        publishUserRegisteredEvent(user);

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toSummary(user));
    }

    public AuthResponse login(LoginRequest req) {
        String normalizedEmail = req.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!user.isActive()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account has been suspended");
        }

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toSummary(user));
    }

    public UserSummary getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return toSummary(user);
    }

    public Map<String, Object> validateToken(String token) {
        try {
            Claims claims = jwtService.parseToken(token);
            Map<String, Object> result = new HashMap<>();
            result.put("valid", true);
            result.put("userId", claims.get("userId"));
            result.put("email", claims.getSubject());
            result.put("role", claims.get("role"));
            result.put("fullName", claims.get("fullName"));
            return result;
        } catch (Exception ex) {
            return Map.of("valid", false, "message", "Invalid or expired token");
        }
    }

    private void syncCustomerProfile(User user, String address) {
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("userId", user.getId());
            payload.put("fullName", user.getFullName());
            payload.put("email", user.getEmail());
            payload.put("phone", user.getPhone());
            payload.put("address", address != null ? address : "");
            restTemplate.postForEntity(customerServiceUrl + "/internal/customers", payload, Object.class);
        } catch (Exception ex) {
            log.warn("Could not immediately sync customer profile for user {}: {}", user.getId(), ex.getMessage());
        }
    }

    private void publishUserRegisteredEvent(User user) {
        try {
            Map<String, Object> event = new HashMap<>();
            event.put("eventType", "USER_REGISTERED");
            event.put("userId", user.getId());
            event.put("fullName", user.getFullName());
            event.put("email", user.getEmail());
            event.put("role", user.getRole().name());
            event.put("timestamp", Instant.now().toString());
            kafkaTemplate.send(TOPIC_USER_REGISTERED, String.valueOf(user.getId()), event);
        } catch (Exception ex) {
            log.warn("Kafka unavailable while publishing user-registered event: {}", ex.getMessage());
        }
    }

    private UserSummary toSummary(User user) {
        return new UserSummary(user.getId(), user.getFullName(), user.getEmail(), user.getPhone(), user.getRole().name());
    }
}
