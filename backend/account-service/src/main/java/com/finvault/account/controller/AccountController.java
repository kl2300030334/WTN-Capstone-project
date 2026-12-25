package com.finvault.account.controller;

import com.finvault.account.dto.AccountDtos.*;
import com.finvault.account.entity.BankAccount;
import com.finvault.account.service.AccountService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping("/api/accounts")
    public ResponseEntity<List<BankAccount>> getMyAccounts(@RequestHeader("X-User-Id") Long userId) {
        return ResponseEntity.ok(accountService.getMyAccounts(userId));
    }

    @PostMapping("/api/accounts")
    public ResponseEntity<BankAccount> createAccount(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader(value = "X-User-Name", required = false) String fullName,
            @Valid @RequestBody CreateAccountRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(accountService.createAccount(userId, fullName, req));
    }

    @GetMapping("/api/accounts/{accountNumber}")
    public ResponseEntity<BankAccount> getAccount(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @PathVariable String accountNumber) {
        return ResponseEntity.ok(accountService.getAccountByNumber(accountNumber, userId, role));
    }

    @GetMapping("/api/accounts/{accountNumber}/balance")
    public ResponseEntity<Map<String, Object>> getBalance(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @PathVariable String accountNumber) {
        BankAccount account = accountService.getAccountByNumber(accountNumber, userId, role);
        return ResponseEntity.ok(Map.of(
                "accountNumber", account.getAccountNumber(),
                "accountType", account.getAccountType(),
                "balance", account.getBalance(),
                "currency", account.getCurrency(),
                "status", account.getStatus()
        ));
    }

    @PostMapping("/api/accounts/{accountNumber}/deposit")
    public ResponseEntity<Map<String, Object>> deposit(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @PathVariable String accountNumber,
            @Valid @RequestBody CashOperationRequest req) {
        return ResponseEntity.ok(accountService.deposit(accountNumber, userId, role, req));
    }

    @PostMapping("/api/accounts/{accountNumber}/withdraw")
    public ResponseEntity<Map<String, Object>> withdraw(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @PathVariable String accountNumber,
            @Valid @RequestBody CashOperationRequest req) {
        return ResponseEntity.ok(accountService.withdraw(accountNumber, userId, role, req));
    }

    // Internal endpoints for FundTransferService
    @GetMapping("/internal/accounts/{accountNumber}")
    public ResponseEntity<BankAccount> getInternal(@PathVariable String accountNumber) {
        return ResponseEntity.ok(accountService.getAccountInternal(accountNumber));
    }

    @PostMapping("/internal/accounts/{accountNumber}/debit")
    public ResponseEntity<BankAccount> debitInternal(
            @PathVariable String accountNumber,
            @RequestBody Map<String, BigDecimal> body) {
        return ResponseEntity.ok(accountService.debitInternal(accountNumber, body.get("amount")));
    }

    @PostMapping("/internal/accounts/{accountNumber}/credit")
    public ResponseEntity<BankAccount> creditInternal(
            @PathVariable String accountNumber,
            @RequestBody Map<String, BigDecimal> body) {
        return ResponseEntity.ok(accountService.creditInternal(accountNumber, body.get("amount")));
    }

    // Admin endpoints
    @GetMapping("/api/admin/accounts")
    public ResponseEntity<List<BankAccount>> allAccounts(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        return ResponseEntity.ok(accountService.getAllAccounts());
    }

    @GetMapping("/api/admin/accounts/stats")
    public ResponseEntity<Map<String, Object>> stats(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        return ResponseEntity.ok(accountService.getAdminStats());
    }

    @PatchMapping("/api/admin/accounts/{id}/status")
    public ResponseEntity<BankAccount> updateStatus(
            @RequestHeader("X-User-Role") String role,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        requireAdmin(role);
        return ResponseEntity.ok(accountService.updateAccountStatus(id, body.getOrDefault("status", "")));
    }

    private void requireAdmin(String role) {
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin privileges required");
        }
    }
}
