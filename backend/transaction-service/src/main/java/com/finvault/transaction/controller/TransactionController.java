package com.finvault.transaction.controller;

import com.finvault.transaction.entity.TransactionRecord;
import com.finvault.transaction.repository.TransactionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@RestController
public class TransactionController {

    private final TransactionRepository transactionRepository;

    public TransactionController(TransactionRepository transactionRepository) {
        this.transactionRepository = transactionRepository;
    }

    @PostMapping("/internal/transactions")
    public ResponseEntity<TransactionRecord> recordInternal(@RequestBody Map<String, Object> body) {
        TransactionRecord txn = new TransactionRecord();
        txn.setReferenceNumber(String.valueOf(body.get("referenceNumber")));
        txn.setAccountNumber(String.valueOf(body.get("accountNumber")));
        txn.setUserId(Long.valueOf(String.valueOf(body.get("userId"))));
        txn.setType(TransactionRecord.TransactionType.valueOf(String.valueOf(body.get("type")).toUpperCase()));
        txn.setAmount(new BigDecimal(String.valueOf(body.get("amount"))));
        if (body.get("balanceAfter") != null) {
            txn.setBalanceAfter(new BigDecimal(String.valueOf(body.get("balanceAfter"))));
        }
        txn.setDescription(body.get("description") != null ? String.valueOf(body.get("description")) : "");
        txn.setCounterpartyAccount(body.get("counterpartyAccount") != null ? String.valueOf(body.get("counterpartyAccount")) : null);
        txn.setStatus(TransactionRecord.TransactionStatus.valueOf(
                body.getOrDefault("status", "SUCCESS").toString().toUpperCase()));

        return ResponseEntity.status(HttpStatus.CREATED).body(transactionRepository.save(txn));
    }

    @GetMapping("/api/transactions")
    public ResponseEntity<List<TransactionRecord>> getMyTransactions(
            @RequestHeader("X-User-Id") Long userId,
            @RequestParam(required = false) String accountNumber,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String search) {
        List<TransactionRecord> txns = transactionRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return ResponseEntity.ok(filterTransactions(txns, accountNumber, type, search));
    }

    @GetMapping("/api/transactions/account/{accountNumber}")
    public ResponseEntity<List<TransactionRecord>> getByAccount(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @PathVariable String accountNumber) {
        List<TransactionRecord> txns = transactionRepository.findByAccountNumberOrderByCreatedAtDesc(accountNumber);
        if (!"ADMIN".equalsIgnoreCase(role)) {
            txns = txns.stream().filter(t -> t.getUserId().equals(userId)).collect(Collectors.toList());
        }
        return ResponseEntity.ok(txns);
    }

    @GetMapping("/api/admin/transactions")
    public ResponseEntity<List<TransactionRecord>> getAllTransactions(
            @RequestHeader("X-User-Role") String role,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String search) {
        requireAdmin(role);
        List<TransactionRecord> txns = transactionRepository.findAllByOrderByCreatedAtDesc();
        return ResponseEntity.ok(filterTransactions(txns, null, type, search));
    }

    @GetMapping("/api/admin/reports/summary")
    public ResponseEntity<Map<String, Object>> getAdminSummary(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        List<TransactionRecord> all = transactionRepository.findAllByOrderByCreatedAtDesc();

        BigDecimal depositVol = transactionRepository.sumByType(TransactionRecord.TransactionType.DEPOSIT);
        BigDecimal withdrawVol = transactionRepository.sumByType(TransactionRecord.TransactionType.WITHDRAWAL);
        BigDecimal transferVol = transactionRepository.sumByType(TransactionRecord.TransactionType.TRANSFER_DEBIT);

        Map<String, BigDecimal> volumeByType = new LinkedHashMap<>();
        volumeByType.put("DEPOSIT", depositVol);
        volumeByType.put("WITHDRAWAL", withdrawVol);
        volumeByType.put("TRANSFER", transferVol);

        // Daily summary (last 7 days)
        Map<LocalDate, Map<String, Object>> dailyMap = new LinkedHashMap<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = LocalDate.now().minusDays(i);
            Map<String, Object> entry = new HashMap<>();
            entry.put("date", d.toString());
            entry.put("volume", BigDecimal.ZERO);
            entry.put("count", 0);
            dailyMap.put(d, entry);
        }
        for (TransactionRecord t : all) {
            LocalDate d = t.getCreatedAt().toLocalDate();
            if (dailyMap.containsKey(d)) {
                Map<String, Object> entry = dailyMap.get(d);
                entry.put("volume", ((BigDecimal) entry.get("volume")).add(t.getAmount()));
                entry.put("count", ((Integer) entry.get("count")) + 1);
            }
        }

        Map<String, Object> report = new HashMap<>();
        report.put("totalTransactions", all.size());
        report.put("totalDepositVolume", depositVol);
        report.put("totalWithdrawalVolume", withdrawVol);
        report.put("totalTransferVolume", transferVol);
        report.put("depositCount", transactionRepository.countByType(TransactionRecord.TransactionType.DEPOSIT));
        report.put("withdrawalCount", transactionRepository.countByType(TransactionRecord.TransactionType.WITHDRAWAL));
        report.put("transferCount", transactionRepository.countByType(TransactionRecord.TransactionType.TRANSFER_DEBIT));
        report.put("volumeByType", volumeByType);
        report.put("dailyActivity", new ArrayList<>(dailyMap.values()));
        return ResponseEntity.ok(report);
    }

    private List<TransactionRecord> filterTransactions(List<TransactionRecord> list, String accountNumber, String type, String search) {
        return list.stream()
                .filter(t -> accountNumber == null || accountNumber.isBlank() || t.getAccountNumber().equalsIgnoreCase(accountNumber))
                .filter(t -> type == null || type.isBlank() || type.equalsIgnoreCase("ALL") || t.getType().name().equalsIgnoreCase(type))
                .filter(t -> {
                    if (search == null || search.isBlank()) return true;
                    String q = search.toLowerCase();
                    return (t.getReferenceNumber() != null && t.getReferenceNumber().toLowerCase().contains(q))
                            || (t.getDescription() != null && t.getDescription().toLowerCase().contains(q))
                            || (t.getAccountNumber() != null && t.getAccountNumber().toLowerCase().contains(q))
                            || (t.getCounterpartyAccount() != null && t.getCounterpartyAccount().toLowerCase().contains(q));
                })
                .collect(Collectors.toList());
    }

    private void requireAdmin(String role) {
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin privileges required");
        }
    }
}
