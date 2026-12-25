package com.finvault.notification.kafka;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finvault.notification.entity.Notification;
import com.finvault.notification.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class BankingEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(BankingEventConsumer.class);

    private final NotificationRepository repository;
    private final ObjectMapper objectMapper;

    public BankingEventConsumer(NotificationRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "transfer-events", groupId = "notification-service-group")
    public void onTransferEvent(String payload) {
        try {
            Map<String, Object> evt = objectMapper.readValue(payload, new TypeReference<>() {});
            String eventType = String.valueOf(evt.get("eventType"));
            String ref = String.valueOf(evt.get("referenceNumber"));
            String amount = String.valueOf(evt.get("amount"));
            String src = String.valueOf(evt.get("sourceAccountNumber"));
            String dst = String.valueOf(evt.get("destinationAccountNumber"));
            Long senderUserId = toLong(evt.get("senderUserId"));
            Long receiverUserId = toLong(evt.get("receiverUserId"));

            if ("TRANSFER_COMPLETED".equals(eventType)) {
                if (senderUserId != null) {
                    String msg = "₹" + amount + " transferred from " + src + " to " + dst + ". Ref: " + ref;
                    repository.save(new Notification(senderUserId, "Fund Transfer Successful", msg, Notification.NotificationType.TRANSFER, ref));
                    log.info("[SMS/EMAIL ALERT] To User {}: {}", senderUserId, msg);
                }
                if (receiverUserId != null && !receiverUserId.equals(senderUserId)) {
                    String msg = "₹" + amount + " credited to " + dst + " from " + src + ". Ref: " + ref;
                    repository.save(new Notification(receiverUserId, "Funds Received", msg, Notification.NotificationType.TRANSFER, ref));
                    log.info("[SMS/EMAIL ALERT] To User {}: {}", receiverUserId, msg);
                }
            } else if ("TRANSFER_FAILED".equals(eventType) && senderUserId != null) {
                String msg = "Transfer of ₹" + amount + " from " + src + " to " + dst + " failed and was refunded. Ref: " + ref;
                repository.save(new Notification(senderUserId, "Transfer Failed & Refunded", msg, Notification.NotificationType.TRANSFER, ref));
            }
        } catch (Exception ex) {
            log.error("Error processing transfer event: {}", ex.getMessage());
        }
    }

    @KafkaListener(topics = "transaction-events", groupId = "notification-service-group")
    public void onTransactionEvent(String payload) {
        try {
            Map<String, Object> evt = objectMapper.readValue(payload, new TypeReference<>() {});
            String type = String.valueOf(evt.get("eventType"));
            String ref = String.valueOf(evt.get("referenceNumber"));
            String acct = String.valueOf(evt.get("accountNumber"));
            String amount = String.valueOf(evt.get("amount"));
            String balAfter = String.valueOf(evt.get("balanceAfter"));
            Long userId = toLong(evt.get("userId"));

            if (userId != null) {
                String title = "DEPOSIT".equals(type) ? "Amount Deposited" : "Amount Withdrawn";
                String verb = "DEPOSIT".equals(type) ? "credited to" : "debited from";
                String msg = "₹" + amount + " " + verb + " " + acct + ". Updated balance: ₹" + balAfter + ". Ref: " + ref;
                repository.save(new Notification(userId, title, msg, Notification.NotificationType.TRANSACTION, ref));
                log.info("[SMS/EMAIL ALERT] To User {}: {}", userId, msg);
            }
        } catch (Exception ex) {
            log.error("Error processing transaction event: {}", ex.getMessage());
        }
    }

    @KafkaListener(topics = "user-registered", groupId = "notification-service-group")
    public void onUserRegistered(String payload) {
        try {
            Map<String, Object> evt = objectMapper.readValue(payload, new TypeReference<>() {});
            Long userId = toLong(evt.get("userId"));
            String fullName = String.valueOf(evt.getOrDefault("fullName", "Customer"));
            if (userId != null) {
                String msg = "Welcome to FinVault Banking, " + fullName + "! Your profile is ready. Open a bank account to start transacting.";
                repository.save(new Notification(userId, "Welcome to FinVault", msg, Notification.NotificationType.ACCOUNT, null));
            }
        } catch (Exception ex) {
            log.error("Error processing user-registered event: {}", ex.getMessage());
        }
    }

    private Long toLong(Object val) {
        if (val == null) return null;
        try {
            return Long.valueOf(String.valueOf(val));
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
