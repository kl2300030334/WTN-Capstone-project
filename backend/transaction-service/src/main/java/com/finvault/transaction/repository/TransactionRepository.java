package com.finvault.transaction.repository;

import com.finvault.transaction.entity.TransactionRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface TransactionRepository extends JpaRepository<TransactionRecord, Long> {
    List<TransactionRecord> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<TransactionRecord> findByAccountNumberOrderByCreatedAtDesc(String accountNumber);
    List<TransactionRecord> findAllByOrderByCreatedAtDesc();
    boolean existsByReferenceNumberAndAccountNumberAndType(
            String referenceNumber, String accountNumber, TransactionRecord.TransactionType type);

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM TransactionRecord t WHERE t.type = :type AND t.status = 'SUCCESS'")
    BigDecimal sumByType(@Param("type") TransactionRecord.TransactionType type);

    long countByType(TransactionRecord.TransactionType type);
}
