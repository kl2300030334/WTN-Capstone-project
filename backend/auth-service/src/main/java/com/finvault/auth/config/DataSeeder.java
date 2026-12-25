package com.finvault.auth.config;

import com.finvault.auth.entity.User;
import com.finvault.auth.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        upsertAdmin("FinVault Admin", "admin@finvault.in", "+91-8341145777", "Kollisetty@12");
        seedIfMissing("Rahul Sharma", "rahul@finvault.in", "+91-9820112233", "Customer@123", User.Role.CUSTOMER);
        seedIfMissing("Priya Patel", "priya@finvault.in", "+91-9820445566", "Customer@123", User.Role.CUSTOMER);
    }

    private void upsertAdmin(String name, String email, String phone, String rawPassword) {
        User admin = userRepository.findByEmailIgnoreCase(email)
                .or(() -> userRepository.findByEmailIgnoreCase("admin@finvault.in"))
                .or(() -> userRepository.findAll().stream()
                        .filter(u -> u.getRole() == User.Role.ADMIN)
                        .findFirst())
                .orElseGet(() -> new User(name, email, phone, passwordEncoder.encode(rawPassword), User.Role.ADMIN));

        admin.setFullName(name);
        admin.setEmail(email);
        admin.setPhone(phone);
        admin.setPasswordHash(passwordEncoder.encode(rawPassword));
        admin.setRole(User.Role.ADMIN);
        admin.setActive(true);
        userRepository.save(admin);
        log.info("Ensured ADMIN user: {}", email);
    }

    private void seedIfMissing(String name, String email, String phone, String rawPassword, User.Role role) {
        if (!userRepository.existsByEmailIgnoreCase(email)) {
            userRepository.save(new User(name, email, phone, passwordEncoder.encode(rawPassword), role));
            log.info("Seeded {} user: {}", role, email);
        }
    }
}
