-- FinVault Banking & Financial Management System
-- Creates isolated MySQL schemas for each Spring Boot microservice.

CREATE DATABASE IF NOT EXISTS banking_auth
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS banking_customer
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS banking_account
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS banking_transaction
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS banking_transfer
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS banking_notification
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

