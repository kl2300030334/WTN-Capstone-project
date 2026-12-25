package com.finvault.account.service;

import com.finvault.account.dto.AccountDtos.*;
import com.finvault.account.entity.BankAccount;
import com.finvault.account.repository.BankAccountRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String TOPIC_TRANSACTION_EVENTS = "transaction-events";

    private final BankAccountRepository accountRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final RestTemplate restTemplate;
    private final String transactionServiceUrl;

    public AccountService(
            BankAccountRepository accountRepository,
            KafkaTemplate<String, Object> kafkaTemplate,
            RestTemplate restTemplate,
            @Value("${services.transaction-url}") String transactionServiceUrl) {
        this.accountRepository = accountRepository;
        this.kafkaTemplate = kafkaTemplate;
        this.restTemplate = restTemplate;
        this.transactionServiceUrl = transactionServiceUrl;
    }

    public List<BankAccount> getMyAccounts(Long userId) {
        return accountRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public BankAccount getAccountByNumber(String accountNumber, Long userId, String role) {
        BankAccount account = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + accountNumber));
        if (!"ADMIN".equalsIgnoreCase(role) && !account.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this account");
        }
        return account;
    }

    public BankAccount getAccountInternal(String accountNumber) {
        return accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + accountNumber));
    }

    @Transactional
    public BankAccount createAccount(Long userId, String holderName, CreateAccountRequest req) {
        BankAccount.AccountType type;
        try {
            type = BankAccount.AccountType.valueOf(req.getAccountType().trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid account type. Use SAVINGS, CURRENT, or FIXED_DEPOSIT");
        }

        String accountNumber = generateAccountNumber();
        BankAccount account = new BankAccount();
        account.setAccountNumber(accountNumber);
        account.setUserId(userId);
        account.setHolderName(holderName != null && !holderName.isBlank() ? holderName : "Customer");
        account.setAccountType(type);
        BigDecimal initial = req.getInitialDeposit() != null ? req.getInitialDeposit() : BigDecimal.ZERO;
        account.setBalance(initial);
        account.setCurrency("INR");
        account.setIfscCode("FINV0001001");
        account.setBranchName(req.getBranchName() != null && !req.getBranchName().isBlank() ? req.getBranchName() : "Mumbai Main Branch");
        account.setStatus(BankAccount.AccountStatus.ACTIVE);
        account = accountRepository.save(account);

        if (initial.compareTo(BigDecimal.ZERO) > 0) {
            String ref = generateRefNumber();
            recordTransaction(ref, account.getAccountNumber(), userId, "DEPOSIT", initial, initial, "Initial opening deposit", null);
            publishTransactionEvent("DEPOSIT", ref, account.getAccountNumber(), userId, initial, initial, "Initial opening deposit");
        }

        return account;
    }

    @Transactional
    public Map<String, Object> deposit(String accountNumber, Long userId, String role, CashOperationRequest req) {
        BankAccount account = accountRepository.findByAccountNumberForUpdate(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        ensureOwnerOrAdmin(account, userId, role);
        ensureActive(account);

        BigDecimal newBalance = account.getBalance().add(req.getAmount());
        account.setBalance(newBalance);
        accountRepository.save(account);

        String ref = generateRefNumber();
        String desc = req.getDescription() != null && !req.getDescription().isBlank() ? req.getDescription().trim() : "Cash Deposit";
        recordTransaction(ref, accountNumber, account.getUserId(), "DEPOSIT", req.getAmount(), newBalance, desc, null);
        publishTransactionEvent("DEPOSIT", ref, accountNumber, account.getUserId(), req.getAmount(), newBalance, desc);

        Map<String, Object> response = new HashMap<>();
        response.put("referenceNumber", ref);
        response.put("accountNumber", accountNumber);
        response.put("type", "DEPOSIT");
        response.put("amount", req.getAmount());
        response.put("balanceAfter", newBalance);
        response.put("status", "SUCCESS");
        response.put("timestamp", Instant.now().toString());
        return response;
    }

    @Transactional
    public Map<String, Object> withdraw(String accountNumber, Long userId, String role, CashOperationRequest req) {
        BankAccount account = accountRepository.findByAccountNumberForUpdate(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        ensureOwnerOrAdmin(account, userId, role);
        ensureActive(account);

        if (account.getBalance().compareTo(req.getAmount()) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Insufficient balance. Available: ₹" + account.getBalance());
        }

        BigDecimal newBalance = account.getBalance().subtract(req.getAmount());
        account.setBalance(newBalance);
        accountRepository.save(account);

        String ref = generateRefNumber();
        String desc = req.getDescription() != null && !req.getDescription().isBlank() ? req.getDescription().trim() : "Cash Withdrawal";
        recordTransaction(ref, accountNumber, account.getUserId(), "WITHDRAWAL", req.getAmount(), newBalance, desc, null);
        publishTransactionEvent("WITHDRAWAL", ref, accountNumber, account.getUserId(), req.getAmount(), newBalance, desc);

        Map<String, Object> response = new HashMap<>();
        response.put("referenceNumber", ref);
        response.put("accountNumber", accountNumber);
        response.put("type", "WITHDRAWAL");
        response.put("amount", req.getAmount());
        response.put("balanceAfter", newBalance);
        response.put("status", "SUCCESS");
        response.put("timestamp", Instant.now().toString());
        return response;
    }

    @Transactional
    public BankAccount debitInternal(String accountNumber, BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Debit amount must be positive");
        }
        BankAccount account = accountRepository.findByAccountNumberForUpdate(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Source account not found: " + accountNumber));
        ensureActive(account);
        if (account.getBalance().compareTo(amount) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Insufficient balance in " + accountNumber + ". Available: ₹" + account.getBalance());
        }
        account.setBalance(account.getBalance().subtract(amount));
        return accountRepository.save(account);
    }

    @Transactional
    public BankAccount creditInternal(String accountNumber, BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Credit amount must be positive");
        }
        BankAccount account = accountRepository.findByAccountNumberForUpdate(accountNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Destination account not found: " + accountNumber));
        ensureActive(account);
        account.setBalance(account.getBalance().add(amount));
        return accountRepository.save(account);
    }

    public List<BankAccount> getAllAccounts() {
        return accountRepository.findAll();
    }

    public Map<String, Object> getAdminStats() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalAccounts", accountRepository.count());
        stats.put("activeAccounts", accountRepository.countByStatus(BankAccount.AccountStatus.ACTIVE));
        stats.put("frozenAccounts", accountRepository.countByStatus(BankAccount.AccountStatus.FROZEN));
        stats.put("totalDeposits", accountRepository.sumTotalBalance());
        return stats;
    }

    @Transactional
    public BankAccount updateAccountStatus(Long id, String statusStr) {
        BankAccount account = accountRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        try {
            account.setStatus(BankAccount.AccountStatus.valueOf(statusStr.trim().toUpperCase()));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status. Use ACTIVE, FROZEN, or CLOSED");
        }
        return accountRepository.save(account);
    }

    private void ensureOwnerOrAdmin(BankAccount account, Long userId, String role) {
        if (!"ADMIN".equalsIgnoreCase(role) && !account.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not own this account");
        }
    }

    private void ensureActive(BankAccount account) {
        if (account.getStatus() != BankAccount.AccountStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Account " + account.getAccountNumber() + " is " + account.getStatus());
        }
    }

    private String generateAccountNumber() {
        String candidate;
        do {
            long num = 1000000000L + Math.abs(RANDOM.nextLong() % 8999999999L);
            candidate = "ACC" + num;
        } while (accountRepository.existsByAccountNumber(candidate));
        return candidate;
    }

    private String generateRefNumber() {
        String date = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        int rand = 100000 + RANDOM.nextInt(900000);
        return "TXN-" + date + "-" + rand;
    }

    private void recordTransaction(String ref, String accountNumber, Long userId, String type,
                                   BigDecimal amount, BigDecimal balanceAfter, String description, String counterparty) {
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("referenceNumber", ref);
            payload.put("accountNumber", accountNumber);
            payload.put("userId", userId);
            payload.put("type", type);
            payload.put("amount", amount);
            payload.put("balanceAfter", balanceAfter);
            payload.put("description", description);
            payload.put("counterpartyAccount", counterparty);
            payload.put("status", "SUCCESS");
            restTemplate.postForEntity(transactionServiceUrl + "/internal/transactions", payload, Object.class);
        } catch (Exception ex) {
            log.warn("Could not record transaction {} in transaction-service: {}", ref, ex.getMessage());
        }
    }

    private void publishTransactionEvent(String type, String ref, String accountNumber, Long userId,
                                         BigDecimal amount, BigDecimal balanceAfter, String description) {
        try {
            Map<String, Object> event = new HashMap<>();
            event.put("eventType", type);
            event.put("referenceNumber", ref);
            event.put("accountNumber", accountNumber);
            event.put("userId", userId);
            event.put("amount", amount);
            event.put("balanceAfter", balanceAfter);
            event.put("description", description);
            event.put("timestamp", Instant.now().toString());
            kafkaTemplate.send(TOPIC_TRANSACTION_EVENTS, ref, event);
        } catch (Exception ex) {
            log.warn("Kafka unavailable while publishing transaction event {}: {}", ref, ex.getMessage());
        }
    }
}
