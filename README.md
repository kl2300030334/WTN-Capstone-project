# FinVault — Banking and Financial Management System

A full-stack, event-driven **Banking and Financial Management System** built with:
- **React 18 + Vite** Frontend (`:5173`) — Dashboard, Accounts, Transfers, Deposit/Withdraw, Transactions, Beneficiaries, Notifications, Profile & Admin Reports
- **Spring Cloud API Gateway** (`:8080`) — Centralized Request Routing, CORS & JWT Validation
- **6 Spring Boot 3 Microservices**:
  - `auth-service` (`:8081`) — Registration, Login, BCrypt hashing, JWT issuance (`banking_auth`)
  - `customer-service` (`:8082`) — Customer profile, KYC & Beneficiary management (`banking_customer`)
  - `account-service` (`:8083`) — Multi-type account management, balance checking, Deposit/Withdraw, atomic debit/credit with pessimistic row locks (`banking_account`)
  - `transaction-service` (`:8084`) — Transaction ledger, filtering, admin analytics & summary reports (`banking_transaction`)
  - `fund-transfer-service` (`:8085`) — Atomic transfer orchestration, balance validation, compensating rollback, reference number generator & Kafka producer (`banking_transfer`)
  - `notification-service` (`:8086`) — Apache Kafka consumer for `transfer-events`, `transaction-events` & `user-registered` (`banking_notification`)
- **MySQL 8.0** (`:3306`) — Database-per-service architecture
- **Apache Kafka (KRaft mode)** (`:9092`) + Kafka UI (`:8090`)

---

## Architecture

```mermaid
flowchart LR
  UI["React JS Frontend\n(:5173)"] -->|REST + JWT Bearer| GW["Spring Cloud API Gateway\n(:8080)"]
  GW --> AUTH["AuthService\n(:8081)"]
  GW --> CUST["CustomerService\n(:8082)"]
  GW --> ACCT["AccountService\n(:8083)"]
  GW --> TXN["TransactionService\n(:8084)"]
  GW --> TRF["FundTransferService\n(:8085)"]
  GW --> NOTIF["NotificationService\n(:8086)"]

  TRF -->|Validate / Debit / Credit| ACCT
  TRF -->|Ledger Legs| TXN
  ACCT -->|Deposit / Withdraw Entry| TXN
  AUTH -->|Sync Profile| CUST

  TRF -.->|transfer-events| KAFKA[("Apache Kafka\n(:9092)")]
  ACCT -.->|transaction-events| KAFKA
  AUTH -.->|user-registered| KAFKA
  KAFKA -.-> NOTIF

  AUTH --> DB[(MySQL 8.0\n6 Isolated Schemas)]
  CUST --> DB
  ACCT --> DB
  TXN --> DB
  TRF --> DB
  NOTIF --> DB
```

---

## Functional Modules

| # | Module | Frontend Route | Microservice(s) |
|---|--------|---------------|-----------------|
| 1 | Customer Registration & Login | `/register`, `/login` | `auth-service` + `customer-service` |
| 2 | Bank Account Creation & Management | `/accounts` | `account-service` |
| 3 | Account Balance Checking | `/accounts`, `/` | `account-service` |
| 4 | Money Transfer Between Accounts | `/transfer` | `fund-transfer-service` + `account-service` + `transaction-service` + Kafka |
| 5 | Deposit & Withdrawal Management | `/deposit-withdraw` | `account-service` + `transaction-service` + Kafka |
| 6 | Transaction History (+ CSV export) | `/transactions` | `transaction-service` |
| 7 | Beneficiary Management | `/beneficiaries` | `customer-service` |
| 8 | Admin Dashboard & Reports | `/admin` | All services (`/api/admin/**`, role-protected) |

---

## Prerequisites

To run the full stack locally on Windows:
1. **Java JDK 17+** (e.g., Eclipse Temurin 17/21)
2. **Apache Maven 3.9+**
3. **Node.js 20+** & npm
4. **MySQL 8.0** + **Apache Kafka** (easiest via **Docker Desktop**, or using local MySQL 8.0 + Kafka binary)

---

## Quick Start

### 1. Start MySQL 8.0 & Apache Kafka (via Docker Compose)
```powershell
docker compose up -d
```
- MySQL automatically runs [infra/mysql/init.sql](infra/mysql/init.sql) to create all 6 databases (`banking_auth`, `banking_customer`, `banking_account`, `banking_transaction`, `banking_transfer`, `banking_notification`).
- Kafka UI is available at `http://localhost:8090`.

> **Using local MySQL 8.0 instead of Docker?** Run [infra/mysql/init.sql](infra/mysql/init.sql) against your local MySQL 8.0 server:
> ```powershell
> mysql -u root -p < infra/mysql/init.sql
> ```
> (If your local MySQL root password is not `root`, set `$env:DB_PASSWORD="yourpassword"` before starting the services.)

### 2. Build & Start Backend Microservices
```powershell
cd backend
mvn clean package -DskipTests
cd ..
.\start-all.ps1
```
Or start individual services with `mvn spring-boot:run` inside each folder under `backend/`.

### 3. Start React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## Seeded Demo Credentials

| Role | Email | Password | Seeded Accounts |
|------|-------|----------|-----------------|
| **Customer** | `rahul@finvault.in` | `Customer@123` | `ACC1000000001` (Savings, ₹75,000.00) • `ACC1000000003` (Current, ₹1,20,000.00) |
| **Customer** | `priya@finvault.in` | `Customer@123` | `ACC1000000002` (Savings, ₹40,000.00) |
| **Admin** | `admin@finvault.in` | `Admin@123` | Full access to `/admin` (KYC, Account Freeze, Reports) |

---

## Case Study Walkthrough: ₹5,000 Fund Transfer

1. Sign in as **`rahul@finvault.in` / `Customer@123`**.
2. Go to **Transfer Funds** (`/transfer`).
3. Select source account **`ACC1000000001`** (Savings, balance ₹75,000.00).
4. Pick saved beneficiary **Priya Patel (`ACC1000000002`)** (or enter `ACC1000000002`).
5. Click the **`₹5,000`** quick amount chip and submit.
6. What happens behind the scenes:
   - API Gateway validates JWT and injects `X-User-Id`, `X-User-Email`, `X-User-Role`.
   - `FundTransferService` verifies account ownership, active status, and sufficient balance.
   - `AccountService` executes pessimistic row-locked debit (`ACC1000000001`: ₹75,000 → ₹70,000) and credit (`ACC1000000002`: ₹40,000 → ₹45,000), with automatic compensating refund if credit fails.
   - Generates a unique reference number (e.g. `TXN-20261222-483921`).
   - Records `TRANSFER_DEBIT` & `TRANSFER_CREDIT` legs in `TransactionService`.
   - Publishes `TRANSFER_COMPLETED` to Kafka topic `transfer-events`.
   - `NotificationService` consumes the event and saves alerts for both sender and receiver.
7. A printable **Transfer Confirmation Receipt Modal** displays the reference number, updated balance, and timestamp.

### Equivalent REST API (`curl` / PowerShell)

```powershell
# 1. Login and capture JWT
$login = Invoke-RestMethod -Method Post -Uri "http://localhost:8080/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"email":"rahul@finvault.in","password":"Customer@123"}'

# 2. Transfer Rs. 5,000
Invoke-RestMethod -Method Post -Uri "http://localhost:8080/api/transfers" `
  -Headers @{ Authorization = "Bearer $($login.token)" } `
  -ContentType "application/json" `
  -Body '{"sourceAccountNumber":"ACC1000000001","destinationAccountNumber":"ACC1000000002","amount":5000,"remarks":"Case study transfer"}'
```

---

## Project Structure

```text
banking/
├── docker-compose.yml              # MySQL 8.0, Apache Kafka (KRaft), Kafka UI
├── start-all.ps1                   # Launches all Spring Boot services + React app
├── infra/
│   └── mysql/
│       └── init.sql                # Creates all 6 microservice databases
├── backend/
│   ├── pom.xml                     # Parent Maven POM (Spring Boot 3.3.5 / Cloud 2023.0.3)
│   ├── api-gateway/                # Port 8080 — Routing + JWT Validation + CORS
│   ├── auth-service/               # Port 8081 — Auth + JWT + BCrypt
│   ├── customer-service/           # Port 8082 — Profile + KYC + Beneficiaries
│   ├── account-service/            # Port 8083 — Accounts + Deposit/Withdraw + Locks
│   ├── transaction-service/        # Port 8084 — Ledger + Filters + Reports
│   ├── fund-transfer-service/      # Port 8085 — Atomic Transfers + Rollback + Kafka
│   └── notification-service/       # Port 8086 — Kafka Consumer + Alert Inbox
└── frontend/                       # React 18 + Vite + Recharts + Lucide Icons
    └── src/
        ├── api/client.js           # Axios instance + Gateway API modules
        ├── context/AuthContext.jsx # JWT state & unread notification count
        ├── components/             # Layout & ProtectedRoute
        ├── pages/                  # All 10 screens covering Modules 1–8
        └── styles/index.css        # Responsive design system
```
