package com.finvault.customer.controller;

import com.finvault.customer.dto.CustomerDtos.*;
import com.finvault.customer.entity.Beneficiary;
import com.finvault.customer.entity.Customer;
import com.finvault.customer.repository.BeneficiaryRepository;
import com.finvault.customer.repository.CustomerRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
public class CustomerController {

    private final CustomerRepository customerRepository;
    private final BeneficiaryRepository beneficiaryRepository;

    public CustomerController(CustomerRepository customerRepository, BeneficiaryRepository beneficiaryRepository) {
        this.customerRepository = customerRepository;
        this.beneficiaryRepository = beneficiaryRepository;
    }

    @PostMapping("/internal/customers")
    public ResponseEntity<Customer> createInternal(@RequestBody CreateCustomerRequest req) {
        return customerRepository.findByUserId(req.getUserId())
                .map(ResponseEntity::ok)
                .orElseGet(() -> {
                    Customer customer = new Customer();
                    customer.setUserId(req.getUserId());
                    customer.setFullName(req.getFullName());
                    customer.setEmail(req.getEmail());
                    customer.setPhone(req.getPhone());
                    customer.setAddress(req.getAddress());
                    customer.setKycStatus(Customer.KycStatus.PENDING);
                    return ResponseEntity.status(HttpStatus.CREATED).body(customerRepository.save(customer));
                });
    }

    @GetMapping("/api/customers/me")
    public ResponseEntity<Customer> getMyProfile(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader(value = "X-User-Email", required = false) String email,
            @RequestHeader(value = "X-User-Name", required = false) String fullName) {
        Customer customer = customerRepository.findByUserId(userId)
                .orElseGet(() -> {
                    Customer created = new Customer();
                    created.setUserId(userId);
                    created.setEmail(email != null ? email : "user" + userId + "@finvault.in");
                    created.setFullName(fullName != null && !fullName.isBlank() ? fullName : "Customer");
                    created.setKycStatus(Customer.KycStatus.PENDING);
                    return customerRepository.save(created);
                });
        return ResponseEntity.ok(customer);
    }

    @PutMapping("/api/customers/me")
    public ResponseEntity<Customer> updateMyProfile(
            @RequestHeader("X-User-Id") Long userId,
            @Valid @RequestBody UpdateProfileRequest req) {
        Customer customer = customerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer profile not found"));
        customer.setFullName(req.getFullName().trim());
        customer.setPhone(req.getPhone());
        customer.setAddress(req.getAddress());
        customer.setCity(req.getCity());
        customer.setPanNumber(req.getPanNumber());
        return ResponseEntity.ok(customerRepository.save(customer));
    }

    @GetMapping("/api/beneficiaries")
    public ResponseEntity<List<Beneficiary>> listBeneficiaries(@RequestHeader("X-User-Id") Long userId) {
        return ResponseEntity.ok(beneficiaryRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @PostMapping("/api/beneficiaries")
    public ResponseEntity<Beneficiary> addBeneficiary(
            @RequestHeader("X-User-Id") Long userId,
            @Valid @RequestBody BeneficiaryRequest req) {
        String acctNo = req.getAccountNumber().trim().toUpperCase();
        if (beneficiaryRepository.existsByUserIdAndAccountNumber(userId, acctNo)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Beneficiary with this account number already exists");
        }
        Beneficiary b = new Beneficiary();
        b.setUserId(userId);
        b.setName(req.getName().trim());
        b.setAccountNumber(acctNo);
        b.setBankName(req.getBankName().trim());
        b.setIfscCode(req.getIfscCode().trim().toUpperCase());
        b.setNickname(req.getNickname() != null ? req.getNickname().trim() : "");
        b.setVerified(true);
        return ResponseEntity.status(HttpStatus.CREATED).body(beneficiaryRepository.save(b));
    }

    @DeleteMapping("/api/beneficiaries/{id}")
    public ResponseEntity<Map<String, String>> deleteBeneficiary(
            @RequestHeader("X-User-Id") Long userId,
            @PathVariable Long id) {
        Beneficiary b = beneficiaryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Beneficiary not found"));
        beneficiaryRepository.delete(b);
        return ResponseEntity.ok(Map.of("message", "Beneficiary removed successfully"));
    }

    @GetMapping("/api/admin/customers")
    public ResponseEntity<List<Customer>> getAllCustomers(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        return ResponseEntity.ok(customerRepository.findAll());
    }

    @GetMapping("/api/admin/customers/stats")
    public ResponseEntity<Map<String, Object>> getCustomerStats(@RequestHeader("X-User-Role") String role) {
        requireAdmin(role);
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalCustomers", customerRepository.count());
        stats.put("verifiedKyc", customerRepository.countByKycStatus(Customer.KycStatus.VERIFIED));
        stats.put("pendingKyc", customerRepository.countByKycStatus(Customer.KycStatus.PENDING));
        stats.put("rejectedKyc", customerRepository.countByKycStatus(Customer.KycStatus.REJECTED));
        return ResponseEntity.ok(stats);
    }

    @PatchMapping("/api/admin/customers/{id}/kyc")
    public ResponseEntity<Customer> updateKyc(
            @RequestHeader("X-User-Role") String role,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        requireAdmin(role);
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        String statusStr = body.getOrDefault("kycStatus", "").toUpperCase();
        try {
            customer.setKycStatus(Customer.KycStatus.valueOf(statusStr));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid KYC status. Use PENDING, VERIFIED, or REJECTED");
        }
        return ResponseEntity.ok(customerRepository.save(customer));
    }

    private void requireAdmin(String role) {
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin privileges required");
        }
    }
}
