package com.finvault.transfer.controller;

import com.finvault.transfer.dto.TransferRequest;
import com.finvault.transfer.entity.FundTransfer;
import com.finvault.transfer.service.FundTransferService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
public class FundTransferController {

    private final FundTransferService transferService;

    public FundTransferController(FundTransferService transferService) {
        this.transferService = transferService;
    }

    @PostMapping("/api/transfers")
    public ResponseEntity<FundTransfer> transfer(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @Valid @RequestBody TransferRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(transferService.executeTransfer(userId, role, req));
    }

    @GetMapping("/api/transfers")
    public ResponseEntity<List<FundTransfer>> myTransfers(@RequestHeader("X-User-Id") Long userId) {
        return ResponseEntity.ok(transferService.getMyTransfers(userId));
    }

    @GetMapping("/api/transfers/{referenceNumber}")
    public ResponseEntity<FundTransfer> getByRef(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader("X-User-Role") String role,
            @PathVariable String referenceNumber) {
        return ResponseEntity.ok(transferService.getByReference(referenceNumber, userId, role));
    }

    @GetMapping("/api/admin/transfers")
    public ResponseEntity<List<FundTransfer>> allTransfers(@RequestHeader("X-User-Role") String role) {
        if (!"ADMIN".equalsIgnoreCase(role)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin privileges required");
        }
        return ResponseEntity.ok(transferService.getAllTransfers());
    }
}
