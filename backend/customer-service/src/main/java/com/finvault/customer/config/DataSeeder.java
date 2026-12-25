package com.finvault.customer.config;

import com.finvault.customer.entity.Beneficiary;
import com.finvault.customer.entity.Customer;
import com.finvault.customer.repository.BeneficiaryRepository;
import com.finvault.customer.repository.CustomerRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements CommandLineRunner {

    private final CustomerRepository customerRepository;
    private final BeneficiaryRepository beneficiaryRepository;

    public DataSeeder(CustomerRepository customerRepository, BeneficiaryRepository beneficiaryRepository) {
        this.customerRepository = customerRepository;
        this.beneficiaryRepository = beneficiaryRepository;
    }

    @Override
    public void run(String... args) {
        seedCustomer(1L, "FinVault Admin", "admin@finvault.in", "+91-8341145777", "FinVault HQ, BKC", "Mumbai", "AAACF1234A", Customer.KycStatus.VERIFIED);
        seedCustomer(2L, "Rahul Sharma", "rahul@finvault.in", "+91-9820112233", "42 Marine Drive", "Mumbai", "ABCPS1234F", Customer.KycStatus.VERIFIED);
        seedCustomer(3L, "Priya Patel", "priya@finvault.in", "+91-9820445566", "18 Indiranagar 100ft Rd", "Bengaluru", "DEFPP5678K", Customer.KycStatus.VERIFIED);

        if (!beneficiaryRepository.existsByUserIdAndAccountNumber(2L, "ACC1000000002")) {
            Beneficiary b = new Beneficiary();
            b.setUserId(2L);
            b.setName("Priya Patel");
            b.setAccountNumber("ACC1000000002");
            b.setBankName("FinVault Bank");
            b.setIfscCode("FINV0001001");
            b.setNickname("Priya Savings");
            b.setVerified(true);
            beneficiaryRepository.save(b);
        }

        if (!beneficiaryRepository.existsByUserIdAndAccountNumber(2L, "ACC1000000003")) {
            Beneficiary b = new Beneficiary();
            b.setUserId(2L);
            b.setName("Rahul Sharma");
            b.setAccountNumber("ACC1000000003");
            b.setBankName("FinVault Bank");
            b.setIfscCode("FINV0001001");
            b.setNickname("My Current A/C");
            b.setVerified(true);
            beneficiaryRepository.save(b);
        }
    }

    private void seedCustomer(Long userId, String name, String email, String phone,
                              String address, String city, String pan, Customer.KycStatus kyc) {
        Customer c = customerRepository.findByUserId(userId).orElseGet(() -> {
            Customer created = new Customer();
            created.setUserId(userId);
            return created;
        });
        c.setFullName(name);
        c.setEmail(email);
        c.setPhone(phone);
        if (c.getAddress() == null || c.getAddress().isBlank()) c.setAddress(address);
        if (c.getCity() == null || c.getCity().isBlank()) c.setCity(city);
        if (c.getPanNumber() == null || c.getPanNumber().isBlank()) c.setPanNumber(pan);
        if (c.getId() == null) c.setKycStatus(kyc);
        customerRepository.save(c);
    }
}
