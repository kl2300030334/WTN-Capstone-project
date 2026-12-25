package com.finvault.transfer.service;

import com.finvault.transfer.dto.TransferRequest;
import com.finvault.transfer.entity.FundTransfer;
import com.finvault.transfer.repository.FundTransferRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.*;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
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
public class FundTransferService {

    private static final Logger log = LoggerFactory.getLogger(FundTransferService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String TOPIC_TRANSFER_EVENTS = "transfer-events";

    private final FundTransferRepository transferRepository;
    private final RestTemplate restTemplate;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final String accountServiceUrl;
    private final String transactionServiceUrl;

    public FundTransferService(
            FundTransferRepository transferRepository,
            RestTemplate restTemplate,
            KafkaTemplate<String, Object> kafkaTemplate,
            @Value("${services.account-url}") String accountServiceUrl,
            @Value("${services.transaction-url}") String transactionServiceUrl) {
        this.transferRepository = transferRepository;
        this.restTemplate = restTemplate;
        this.kafkaTemplate = kafkaTemplate;
        this.accountServiceUrl = accountServiceUrl;
        this.transactionServiceUrl = transactionServiceUrl;
    }

    public FundTransfer executeTransfer(Long userId, String role, TransferRequest req) {
        String srcAcct = req.getSourceAccountNumber().trim().toUpperCase();
        String dstAcct = req.getDestinationAccountNumber().trim().toUpperCase();
        BigDecimal amount = req.getAmount();
        String remarks = (req.getRemarks() != null && !req.getRemarks().isBlank())
                ? req.getRemarks().trim()
                : "Fund Transfer";

        if (srcAcct.equalsIgnoreCase(dstAcct)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Source and destination accounts cannot be the same");
        }

        // 1. Validate source account
        Map<String, Object> source = fetchAccount(srcAcct, "Source account");
        Long sourceOwnerId = Long.valueOf(String.valueOf(source.get("userId")));
        if (!"ADMIN".equalsIgnoreCase(role) && !sourceOwnerId.equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You are not authorized to transfer from account " + srcAcct);
        }
        String srcStatus = String.valueOf(source.get("status"));
        if (!"ACTIVE".equalsIgnoreCase(srcStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Source account " + srcAcct + " is " + srcStatus);
        }
        BigDecimal currentBalance = new BigDecimal(String.valueOf(source.get("balance")));
        if (currentBalance.compareTo(amount) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Insufficient balance in " + srcAcct + ". Available: ₹" + currentBalance);
        }

        // 2. Validate destination account
        Map<String, Object> dest = fetchAccount(dstAcct, "Destination account");
        String dstStatus = String.valueOf(dest.get("status"));
        if (!"ACTIVE".equalsIgnoreCase(dstStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Destination account " + dstAcct + " is " + dstStatus);
        }
        Long destOwnerId = Long.valueOf(String.valueOf(dest.get("userId")));
        String destHolderName = dest.get("holderName") != null ? String.valueOf(dest.get("holderName")) : "Beneficiary";

        String refNumber = generateReferenceNumber();
        FundTransfer transfer = new FundTransfer();
        transfer.setReferenceNumber(refNumber);
        transfer.setInitiatedByUserId(userId);
        transfer.setSourceAccountNumber(srcAcct);
        transfer.setDestinationAccountNumber(dstAcct);
        transfer.setDestinationHolderName(destHolderName);
        transfer.setAmount(amount);
        transfer.setRemarks(remarks);

        // 3. Atomic debit source account
        Map<String, Object> debitedSource;
        try {
            debitedSource = callAccountMutation(srcAcct, "debit", amount);
        } catch (HttpStatusCodeException ex) {
            transfer.setStatus(FundTransfer.TransferStatus.FAILED);
            transfer.setFailureReason(extractErrorMessage(ex));
            transferRepository.save(transfer);
            throw new ResponseStatusException(ex.getStatusCode(), transfer.getFailureReason());
        }

        // 4. Atomic credit destination account with compensating rollback
        Map<String, Object> creditedDest;
        try {
            creditedDest = callAccountMutation(dstAcct, "credit", amount);
        } catch (Exception ex) {
            log.error("Credit failed for {} on ref {}. Executing compensating refund to {}", dstAcct, refNumber, srcAcct);
            try {
                callAccountMutation(srcAcct, "credit", amount);
            } catch (Exception rollbackEx) {
                log.error("CRITICAL: Compensating refund failed for {}: {}", refNumber, rollbackEx.getMessage());
            }
            transfer.setStatus(FundTransfer.TransferStatus.FAILED);
            transfer.setFailureReason("Credit to destination failed; amount refunded to source account");
            transferRepository.save(transfer);
            publishTransferEvent("TRANSFER_FAILED", transfer, sourceOwnerId, destOwnerId);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, transfer.getFailureReason());
        }

        BigDecimal sourceBalanceAfter = new BigDecimal(String.valueOf(debitedSource.get("balance")));
        BigDecimal destBalanceAfter = new BigDecimal(String.valueOf(creditedDest.get("balance")));

        transfer.setSourceBalanceAfter(sourceBalanceAfter);
        transfer.setStatus(FundTransfer.TransferStatus.COMPLETED);
        transfer = transferRepository.save(transfer);

        // 5. Record debit and credit ledger legs in TransactionService
        recordTransaction(refNumber, srcAcct, sourceOwnerId, "TRANSFER_DEBIT", amount, sourceBalanceAfter,
                remarks + " (To " + dstAcct + ")", dstAcct);
        recordTransaction(refNumber, dstAcct, destOwnerId, "TRANSFER_CREDIT", amount, destBalanceAfter,
                remarks + " (From " + srcAcct + ")", srcAcct);

        // 6. Publish Kafka event for NotificationService
        publishTransferEvent("TRANSFER_COMPLETED", transfer, sourceOwnerId, destOwnerId);

        return transfer;
    }

    public List<FundTransfer> getMyTransfers(Long userId) {
        return transferRepository.findByInitiatedByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<FundTransfer> getAllTransfers() {
        return transferRepository.findAllByOrderByCreatedAtDesc();
    }

    public FundTransfer getByReference(String referenceNumber, Long userId, String role) {
        FundTransfer t = transferRepository.findByReferenceNumber(referenceNumber)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transfer not found: " + referenceNumber));
        if (!"ADMIN".equalsIgnoreCase(role) && !t.getInitiatedByUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to view this transfer");
        }
        return t;
    }

    private Map<String, Object> fetchAccount(String accountNumber, String label) {
        try {
            ResponseEntity<Map<String, Object>> resp = restTemplate.exchange(
                    accountServiceUrl + "/internal/accounts/" + accountNumber,
                    HttpMethod.GET,
                    null,
                    new ParameterizedTypeReference<>() {}
            );
            if (resp.getBody() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, label + " not found: " + accountNumber);
            }
            return resp.getBody();
        } catch (HttpStatusCodeException ex) {
            throw new ResponseStatusException(ex.getStatusCode(), label + " not found: " + accountNumber);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Account service is unavailable");
        }
    }

    private Map<String, Object> callAccountMutation(String accountNumber, String operation, BigDecimal amount) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, BigDecimal>> entity = new HttpEntity<>(Map.of("amount", amount), headers);
        ResponseEntity<Map<String, Object>> resp = restTemplate.exchange(
                accountServiceUrl + "/internal/accounts/" + accountNumber + "/" + operation,
                HttpMethod.POST,
                entity,
                new ParameterizedTypeReference<>() {}
        );
        return resp.getBody();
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
            log.warn("Failed to record {} for transfer {}: {}", type, ref, ex.getMessage());
        }
    }

    private void publishTransferEvent(String eventType, FundTransfer transfer, Long senderUserId, Long receiverUserId) {
        try {
            Map<String, Object> event = new HashMap<>();
            event.put("eventType", eventType);
            event.put("referenceNumber", transfer.getReferenceNumber());
            event.put("senderUserId", senderUserId);
            event.put("receiverUserId", receiverUserId);
            event.put("sourceAccountNumber", transfer.getSourceAccountNumber());
            event.put("destinationAccountNumber", transfer.getDestinationAccountNumber());
            event.put("destinationHolderName", transfer.getDestinationHolderName());
            event.put("amount", transfer.getAmount());
            event.put("sourceBalanceAfter", transfer.getSourceBalanceAfter());
            event.put("remarks", transfer.getRemarks());
            event.put("status", transfer.getStatus().name());
            event.put("timestamp", Instant.now().toString());
            kafkaTemplate.send(TOPIC_TRANSFER_EVENTS, transfer.getReferenceNumber(), event);
            log.info("Published Kafka event {} for {}", eventType, transfer.getReferenceNumber());
        } catch (Exception ex) {
            log.warn("Kafka unavailable while publishing {} event {}: {}", eventType, transfer.getReferenceNumber(), ex.getMessage());
        }
    }

    private String generateReferenceNumber() {
        String date = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        String ref;
        do {
            int rand = 100000 + RANDOM.nextInt(900000);
            ref = "TXN-" + date + "-" + rand;
        } while (transferRepository.existsByReferenceNumber(ref));
        return ref;
    }

    private String extractErrorMessage(HttpStatusCodeException ex) {
        String body = ex.getResponseBodyAsString();
        if (body != null && body.contains("\"message\"")) {
            int idx = body.indexOf("\"message\"");
            int colon = body.indexOf(":", idx);
            int start = body.indexOf("\"", colon + 1);
            int end = body.indexOf("\"", start + 1);
            if (start > 0 && end > start) {
                return body.substring(start + 1, end);
            }
        }
        return "Transfer failed: " + ex.getStatusText();
    }
}
