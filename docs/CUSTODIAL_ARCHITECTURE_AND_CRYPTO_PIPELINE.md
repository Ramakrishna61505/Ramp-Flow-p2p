# RAMP-FLOW: Custodial Wallet Architecture & Real Crypto Processing Guide

> **Document Status:** Active Technical Specification & Future Implementation Guide  
> **Target Audience:** Engineering, DevOps, Security & Product Teams  
> **Applies to:** RAMP-FLOW Institutional INR P2P Protocol (`@ramp-flow/custody`, `@ramp-flow/ledger`, `@ramp-flow/transfers`)

---

## 1. Executive Summary & Core Principle

In an institutional P2P protocol like **RAMP-FLOW**, user trades (buying/selling USDT/USDC with INR via UPI/IMPS) **never execute on-chain**. Doing so would incur massive gas fees, slow block times, and public trade exposure.

Instead, RAMP-FLOW operates a **Hybrid Custodial Model** (identical to Tier-1 exchanges like Binance, Coinbase, and Bybit):

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            OFF-CHAIN (INTERNAL LEDGER)                      │
│                                                                             │
│  - Instant trade locking & releasing (0 gas, 0ms latency)                   │
│  - Double-entry accounting system (@ramp-flow/ledger)                       │
│  - Buyer balance ⇄ Seller balance internal transfers                        │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                         Only touches blockchain when:
                                       │
                      ┌────────────────┴────────────────┐
                      ▼                                 ▼
             DEPOSIT (Inflow)                  WITHDRAWAL (Outflow)
        User sends on-chain crypto          User sends crypto out to
        into RAMP-FLOW deposit address      external self-custody wallet
```

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph External["External World"]
        UserDeposit["User External Wallet\n(MetaMask, Trust, Binance)"]
        UserWithdrawal["User External Destination\n(Personal Hardware/DeFi Wallet)"]
        Blockchain["Blockchains (Polygon, Tron, Solana, Ethereum)"]
    end

    subgraph Ingestion["Deposit & Sweeping Engine"]
        DepAddr["Unique User Deposit Address\n(e.g., 0xDep... / TDep...)"]
        NodeWatcher["Blockchain Monitor / Webhook Indexer\n(Alchemy / QuickNode / Fireblocks)"]
        GasStation["Gas Station Treasury Wallet\n(Funds MATIC/TRX for Gas)"]
        Sweeper["Automated Sweeper Daemon\n(Sweeps USDT to Central Vault)"]
    end

    subgraph Core["RAMP-FLOW Core Backend"]
        CustodyProvider["Custody Provider Abstraction\n(@ramp-flow/custody)"]
        Ledger["Double-Entry Accounting Ledger\n(@ramp-flow/ledger)"]
        OrderEngine["P2P Custody Lock Engine\n(@ramp-flow/orders)"]
        RiskEngine["Risk & Velocity Guard\n(@ramp-flow/risk)"]
    end

    subgraph Treasury["Vault Architecture"]
        HotWallet["Hot Wallet (2-3%)\nAutomated Online Withdrawals"]
        WarmWallet["Warm Wallet (7-10%)\nMulti-Sig Rebalance Buffer"]
        ColdVault["Cold Storage (85-90%)\nAir-Gapped Institutional Multi-Sig"]
    end

    UserDeposit -->|1. Sends USDT| DepAddr
    DepAddr -.->|Monitored by| NodeWatcher
    NodeWatcher -->|2. Validated Webhook| CustodyProvider
    CustodyProvider -->|3. Credit AVAILABLE| Ledger
    Ledger <-->|4. Locks / Releases in P2P| OrderEngine

    GasStation -->|5a. Sends Native Gas| DepAddr
    DepAddr -->|5b. Sweeps 100% USDT| HotWallet
    HotWallet -->|Rebalance Excess| WarmWallet
    WarmWallet -->|Rebalance Excess| ColdVault

    Ledger -->|6. Withdrawal Request| RiskEngine
    RiskEngine -->|7. Approved| HotWallet
    HotWallet -->|8. Signs & Broadcasts| Blockchain
    Blockchain -->|9. Confirmed Transfer| UserWithdrawal
```

---

## 3. Database Schema: What to Store & Manage

To manage on-chain assets safely, the backend database requires the following tables:

### A. `custody_wallets` & `deposit_addresses`
Stores the mapping of users to their dedicated deposit addresses:
```sql
CREATE TABLE deposit_addresses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    asset VARCHAR(10) NOT NULL,            -- 'USDT', 'USDC'
    network VARCHAR(20) NOT NULL,          -- 'POLYGON', 'TRON', 'ETHEREUM', 'SOLANA'
    address VARCHAR(128) NOT NULL UNIQUE,  -- On-chain address given to user
    derivation_index INT,                  -- BIP-44 index (if self-hosted)
    provider_ref VARCHAR(128),             -- Vendor ID (if Fireblocks/BitGo)
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### B. `custody_transactions`
Auditable record of all on-chain transactions (incoming deposits, sweeps, outgoing withdrawals):
```sql
CREATE TABLE custody_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tx_type VARCHAR(20) NOT NULL,          -- 'DEPOSIT', 'SWEEP', 'WITHDRAWAL', 'GAS_TOPUP'
    asset VARCHAR(10) NOT NULL,
    network VARCHAR(20) NOT NULL,
    tx_hash VARCHAR(128) UNIQUE,           -- NULL until broadcast
    from_address VARCHAR(128) NOT NULL,
    to_address VARCHAR(128) NOT NULL,
    amount NUMERIC(28, 8) NOT NULL,
    network_fee NUMERIC(28, 8) DEFAULT 0,
    status VARCHAR(20) NOT NULL,           -- 'PENDING', 'CONFIRMED', 'FAILED'
    confirmations INT DEFAULT 0,
    required_confirmations INT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### C. Double-Entry Balances (`ledger_accounts` & `ledger_entries`)
Already defined in `@ramp-flow/ledger`. Ensures user balances never drift from platform assets:
- **`AVAILABLE`**: Funds free to trade or withdraw.
- **`LOCKED_IN_TRADE`**: Funds in custody during a P2P trade room session.
- **`PLATFORM_FEES`**: Accumulated platform fee revenues.

---

## 4. Processing Real Crypto Deposits

### Step 1: User Requests Address
When a user opens the Deposit modal:
1. Check if `deposit_addresses` already has an active address for `(user_id, asset, network)`.
2. If not, call `custodyProvider.getDepositAddress(...)`:
   - Under MPC/Vendor: Calls API to provision a fresh sub-address.
   - Under Self-Hosted: Increments `bip44_derivation_index` and derives public key.
3. Return address and QR code to the user interface.

### Step 2: Blockchain Monitoring
Do not rely on the client frontend to notify you of deposits. Use an independent backend listener:
- **Option A (Webhooks - Recommended):** Custody vendor or node provider (Alchemy Webhooks, Tatum, QuickNode) posts HTTP notification upon detecting transactions to registered addresses.
- **Option B (Block Poller Daemon):** Background worker scanning each new finalized block for transfers matching `deposit_addresses.address`.

### Step 3: Confirmation Lifecycle & Ledger Credit
```
User sends Tx ──► 0-Conf Detected ──► Reaches Safety Threshold ──► Atomic DB Transaction:
                  Status: PENDING     (e.g., 64 blocks on Polygon)   1. Update tx: CONFIRMED
                                                                     2. Credit user AVAILABLE balance
                                                                     3. Send In-App & Email Alert
```

**Recommended Confirmation Thresholds:**
- **Polygon (PoS):** 64-128 blocks (~2-4 minutes) to avoid reorganization risk.
- **Tron (TRC-20):** 19 blocks (~1 minute).
- **Ethereum (ERC-20):** 12-32 blocks (~3-6 minutes).
- **Solana:** Finalized commit (~15-30 seconds).

---

## 5. Network Fees & The Sweeping Engine (Critical)

### The "Zero-Gas" Token Dilemma
When a user deposits **100 USDT** on Polygon or Tron:
- The deposit address holds **100 USDT**.
- The deposit address holds **0 MATIC / 0 TRX (Native Gas)**.
- **Tokens cannot move without native gas.** You cannot sweep the 100 USDT into your Central Treasury without native gas in that specific address.

### The Automated Sweeping Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant DepAddr as User Deposit Address
    participant Daemon as Sweeper Daemon
    participant GasStation as Gas Station Hot Wallet
    participant Vault as Central Treasury Hot Wallet
    participant Ledger as Ledger Service

    User->>DepAddr: Transfers 100.00 USDT
    Note over DepAddr: Holds 100 USDT, 0 Gas
    Daemon->>DepAddr: Detects confirmed deposit
    Daemon->>Ledger: Credits User +100.00 USDT Available (User can trade immediately!)
    
    rect rgb(30, 41, 59)
    Note over Daemon,Vault: Background Sweeping Process (User does not wait for this)
    Daemon->>GasStation: Request gas funding for DepAddr
    GasStation->>DepAddr: Sends 0.05 MATIC / 15 TRX
    Note over DepAddr: Holds 100 USDT + Gas
    Daemon->>DepAddr: Trigger contract transfer(Vault, 100 USDT)
    DepAddr->>Vault: Sweeps 100 USDT
    end
```

### Optimization Techniques
1. **Threshold Sweeping:** Do not sweep tiny amounts immediately (e.g., sweep only when balance $\ge$ 50 USDT) to avoid gas consuming too much of the deposit.
2. **Account Abstraction / Paymaster (ERC-4337):** Use smart contract deposit forwarders that pay gas directly from a central paymaster in a single transaction.

---

## 6. Processing Real Crypto Sending (Withdrawals)

Withdrawals present the highest financial risk. Implement strict defense-in-depth:

### Multi-Tier Wallet Partitioning

| Tier | % of Total Funds | Key Storage | Access Speed | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Hot Wallet** | 2% – 5% | MPC API / Cloud HSM | Instant (Automated) | Processes routine automated user withdrawals up to daily limit. |
| **Warm Wallet** | 10% – 15% | Multi-Sig (2-of-3) | Minutes (Automated refill threshold) | Buffers funds to refill Hot Wallet when depleted. |
| **Cold Vault** | 80% – 85% | Air-Gapped Hardware / Qualified Custody | Hours / Days (Manual Multi-Sig quorum) | Long-term capital custody. Protected against server compromise. |

### Withdrawal Workflow
1. **User Submits Request**:
   - Asset, Network, Destination Address, Amount.
2. **Validation & Risk Check (`@ramp-flow/risk`)**:
   - User has sufficient `AVAILABLE` balance.
   - User does not have active unresolved disputes.
   - Account velocity within daily limits (e.g., max 5,000 USDT/day without Tier-3 KYC).
   - Destination address passes SANCTION / AML blacklist check (Chainalysis / TRM Labs API).
3. **Lock & Deduct Ledger**:
   - `AVAILABLE` balance decremented immediately to prevent double-spending.
   - Platform withdrawal fee deducted (e.g., Flat 1.5 USDT).
4. **Broadcast via Hot Wallet**:
   - Hot wallet signs and broadcasts transfer transaction.
   - Store `tx_hash` and monitor for confirmation.
   - Display clickable block explorer link (e.g., PolygonScan, TronScan) to the user.

---

## 7. Implementation Paths Comparison

### Option 1: Institutional MPC Custody Provider (Recommended)
*Vendors: **Fireblocks**, **BitGo**, **Copper**, **Turnkey**, **Coinbase Cloud***

- **How it Works**: You implement the `@ramp-flow/custody` `CustodyProvider` interface by calling vendor REST APIs/SDKs.
- **Advantages**:
  - Zero raw private keys on your servers (MPC key-shares).
  - Built-in Gas Stations, automated sweeping, and address derivation.
  - Institutional insurance coverage against hacks.
  - Pre-built compliance/AML transaction screening.
- **Disadvantages**:
  - Monthly subscription fee ($500–$2,500+/mo) plus per-transaction basis points.

### Option 2: Self-Hosted Infrastructure
*Tools: **Alchemy / QuickNode RPCs** + **AWS KMS / HashiCorp Vault***

- **How it Works**:
  - Run high-availability RPC nodes.
  - Store master seed / signing keys inside AWS KMS or HashiCorp Vault.
  - Build custom background cron jobs for block polling, gas funding, and sweeping.
- **Advantages**:
  - Complete sovereignty; no third-party vendor fees.
- **Disadvantages**:
  - **High security liability:** If AWS root credentials or database leak, hot wallet funds can be drained.
  - Engineering overhead for node maintenance, chain reorganizations, and gas price spikes.

---

## 8. Integration Points in RAMP-FLOW Codebase

The codebase was deliberately designed with this future transition in mind:

| Package | Current State | Production Onboarding Action |
| :--- | :--- | :--- |
| `packages/custody` | Uses `MockCustodyProvider` (`packages/custody/src/mockProvider.ts`). | Implement `ProductionCustodyProvider` conforming to `CustodyProvider` interface in `packages/custody/src/types.ts`. |
| `packages/ledger` | In-memory double-entry ledger. | Back by PostgreSQL tables (`ledger_accounts`, `ledger_entries`) with strict serializable isolation. |
| `packages/transfers` | State machine for `SUBMITTED`, `PENDING_CONFIRMATION`, `CONFIRMED`. | Hook up real blockchain confirmation polling / webhooks. |
| `packages/orders` | Locks seller's custodial balance during active P2P trade. | Unchanged: works identically whether balances were deposited via mock or real blockchain. |

---

## 9. Phased Execution Roadmap

```
Phase 1: Local & Dev (Current)
├── MockCustodyProvider generates deterministic simulated addresses
├── Double-entry ledger enforces exact balance safety
└── Fast dispute arbitration and chat UI testing

Phase 2: Testnet Pilot (Next Step Before Launch)
├── Deploy Hot Wallet on Polygon Amoy / Sepolia testnet
├── Connect QuickNode / Alchemy RPC
├── Test real deposit detection, block confirmation latency, and sweeping
└── Verify withdrawal transaction broadcast and fee deduction

Phase 3: Production Mainnet Launch
├── Finalize institutional vendor agreement (Fireblocks / BitGo / Turnkey)
├── Implement production webhook signature verification
├── Secure Cold Vault and establish Hot Wallet refill policies
└── Conduct third-party smart contract & infrastructure security audit
```
