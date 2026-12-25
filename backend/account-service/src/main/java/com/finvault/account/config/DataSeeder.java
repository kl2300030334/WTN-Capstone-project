package com.finvault.account.config;

import com.finvault.account.entity.BankAccount;
import com.finvault.account.repository.BankAccountRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
public class DataSeeder implements CommandLineRunner {

    private final BankAccountRepository accountRepository;

    public DataSeeder(BankAccountRepository accountRepository) {
        this.accountRepository = accountRepository;
    }

    @Override
    public void run(String... args) {
        seed("ACC1000000001", 2L, "Rahul Sharma", BankAccount.AccountType.SAVINGS, new BigDecimal("75000.00"), "Mumbai Main Branch");
        seed("ACC1000000002", 3L, "Priya Patel", BankAccount.AccountType.SAVINGS, new BigDecimal("40000.00"), "Bengaluru Indiranagar Branch");
        seed("ACC1000000003", 2L, "Rahul Sharma", BankAccount.AccountType.CURRENT, new BigDecimal("120000.00"), "Mumbai BKC Corporate Branch");
    }

    private void seed(String accountNumber, Long userId, String holderName,
                      BankAccount.AccountType type, BigDecimal balance, String branch) {
        if (!accountRepository.existsByAccountNumber(accountNumber)) {
            BankAccount a = new BankAccount();
            a.setAccountNumber(accountNumber);
            a.setUserId(userId);
            a.setHolderName(holderName);
            a.setAccountType(type);
            a.setBalance(balance);
            a.setCurrency("INR");
            a.setIfscCode("FINV0001001");
            a.setBranchName(branch);
            a.setStatus(BankAccount.AccountStatus.ACTIVE);
            accountRepository.save(a);
        }
    }
}
