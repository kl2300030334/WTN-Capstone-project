package com.finvault.transfer.repository;

import com.finvault.transfer.entity.FundTransfer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface FundTransferRepository extends JpaRepository<FundTransfer, Long> {
    List<FundTransfer> findByInitiatedByUserIdOrderByCreatedAtDesc(Long userId);
    List<FundTransfer> findAllByOrderByCreatedAtDesc();
    Optional<FundTransfer> findByReferenceNumber(String referenceNumber);
    boolean existsByReferenceNumber(String referenceNumber);
}
