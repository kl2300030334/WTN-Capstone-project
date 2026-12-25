package com.finvault.notification.controller;

import com.finvault.notification.entity.Notification;
import com.finvault.notification.repository.NotificationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository repository;

    public NotificationController(NotificationRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public ResponseEntity<List<Notification>> listMine(@RequestHeader("X-User-Id") Long userId) {
        return ResponseEntity.ok(repository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> unreadCount(@RequestHeader("X-User-Id") Long userId) {
        return ResponseEntity.ok(Map.of("unreadCount", repository.countByUserIdAndReadFlagFalse(userId)));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<Notification> markRead(
            @RequestHeader("X-User-Id") Long userId,
            @PathVariable Long id) {
        Notification n = repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        n.setReadFlag(true);
        return ResponseEntity.ok(repository.save(n));
    }

    @PostMapping("/read-all")
    public ResponseEntity<Map<String, String>> markAllRead(@RequestHeader("X-User-Id") Long userId) {
        List<Notification> items = repository.findByUserIdOrderByCreatedAtDesc(userId);
        items.forEach(n -> n.setReadFlag(true));
        repository.saveAll(items);
        return ResponseEntity.ok(Map.of("message", "All notifications marked as read"));
    }
}
