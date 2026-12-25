package com.finvault.notification.config;

import com.finvault.notification.entity.Notification;
import com.finvault.notification.repository.NotificationRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements CommandLineRunner {

    private final NotificationRepository repository;

    public DataSeeder(NotificationRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(String... args) {
        if (repository.count() > 0) return;

        repository.save(new Notification(
                2L,
                "Welcome to FinVault",
                "Your Savings (ACC1000000001) and Current (ACC1000000003) accounts are active and KYC verified.",
                Notification.NotificationType.ACCOUNT,
                null
        ));
        repository.save(new Notification(
                2L,
                "Salary Credit Received",
                "₹85,000.00 credited to ACC1000000001. Ref: TXN-SEED-100001",
                Notification.NotificationType.TRANSACTION,
                "TXN-SEED-100001"
        ));
        repository.save(new Notification(
                3L,
                "Welcome to FinVault",
                "Your Savings account (ACC1000000002) is active with balance ₹40,000.00.",
                Notification.NotificationType.ACCOUNT,
                null
        ));
    }
}
