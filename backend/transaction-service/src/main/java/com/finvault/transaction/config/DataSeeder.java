package com.finvault.transaction.config;

import com.finvault.transaction.entity.TransactionRecord;
import com.finvault.transaction.repository.TransactionRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Component
public class DataSeeder implements CommandLineRunner {

    private final TransactionRepository repo;

    public DataSeeder(TransactionRepository repo) {
        this.repo = repo;
    }

    @Override
    public void run(String... args) {
        if (repo.count() > 0) return;

        seed("TXN-SEED-100001", "ACC1000000001", 2L, TransactionRecord.TransactionType.DEPOSIT,
                new BigDecimal("85000.00"), new BigDecimal("85000.00"), "Salary Credit - Nov 2026", null, LocalDateTime.now().minusDays(6));
        seed("TXN-SEED-100002", "ACC1000000001", 2L, TransactionRecord.TransactionType.WITHDRAWAL,
                new BigDecimal("10000.00"), new BigDecimal("75000.00"), "ATM Withdrawal - Bandra", null, LocalDateTime.now().minusDays(4));
        seed("TXN-SEED-100003", "ACC1000000003", 2L, TransactionRecord.TransactionType.DEPOSIT,
                new BigDecimal("120000.00"), new BigDecimal("120000.00"), "Client Retainer Payment", null, LocalDateTime.now().minusDays(3));
        seed("TXN-SEED-100004", "ACC1000000002", 3L, TransactionRecord.TransactionType.DEPOSIT,
                new BigDecimal("40000.00"), new BigDecimal("40000.00"), "Opening Savings Deposit", null, LocalDateTime.now().minusDays(5));
    }

    private void seed(String ref, String acct, Long userId, TransactionRecord.TransactionType type,
                      BigDecimal amount, BigDecimal balAfter, String desc, String counterparty, LocalDateTime when) {
        TransactionRecord r = new TransactionRecord();
        r.setReferenceNumber(ref);
        r.setAccountNumber(acct);
        r.setUserId(userId);
        r.setType(type);
        r.setAmount(amount);
        r.setBalanceAfter(balAfter);
        r.setDescription(desc);
        r.setCounterpartyAccount(counterparty);
        r.setStatus(TransactionRecord.TransactionStatus.SUCCESS);
        r.setCreatedAt(when);
        repo.save(r);
    }
}
