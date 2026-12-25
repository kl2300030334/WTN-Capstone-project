package com.finvault.account.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public class AccountDtos {

    public static class CreateAccountRequest {
        @NotBlank(message = "Account type is required")
        private String accountType;

        @DecimalMin(value = "0.00", message = "Initial deposit cannot be negative")
        private BigDecimal initialDeposit = BigDecimal.ZERO;

        private String branchName = "Mumbai Main Branch";

        public String getAccountType() { return accountType; }
        public void setAccountType(String accountType) { this.accountType = accountType; }
        public BigDecimal getInitialDeposit() { return initialDeposit; }
        public void setInitialDeposit(BigDecimal initialDeposit) { this.initialDeposit = initialDeposit; }
        public String getBranchName() { return branchName; }
        public void setBranchName(String branchName) { this.branchName = branchName; }
    }

    public static class CashOperationRequest {
        @NotNull(message = "Amount is required")
        @DecimalMin(value = "1.00", message = "Amount must be at least ₹1.00")
        private BigDecimal amount;

        private String description;

        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
    }
}
