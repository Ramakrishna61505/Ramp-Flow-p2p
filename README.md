<p align="center">
  <img src="apps/web/public/rampflow-icon.png" alt="RAMP-FLOW" width="96" />
</p>

<h1 align="center">RAMP-FLOW</h1>

<p align="center">
  <strong>Institutional-Grade P2P Crypto On/Off-Ramp for India</strong><br/>
  Buy & sell USDT/USDC with INR — direct UPI & IMPS settlement, zero slippage, 0.25% flat fee.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-active_development-10B981?style=flat-square" alt="Status" />
  <img src="https://img.shields.io/badge/platform-web-0EA5E9?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/license-private-6366F1?style=flat-square" alt="License" />
  <img src="https://img.shields.io/badge/tests-51_passing-10B981?style=flat-square" alt="Tests" />
  <img src="https://img.shields.io/badge/typescript-strict-3178C6?style=flat-square" alt="TypeScript" />
</p>

---

## What is RAMP-FLOW?

**RAMP-FLOW is a production-grade P2P protocol that lets Indian users convert between crypto (USDT/USDC) and INR through direct peer-to-peer trades — settled instantly via UPI or IMPS, with every trade secured by an automated double-entry custody lock.**

It is not an exchange. It is not a DEX. It is a **peer-to-peer marketplace** where verified merchants post buy/sell ads, counterparties accept trades, and the platform holds crypto in custody until fiat payment is confirmed — then releases automatically.

Think of it as **LocalBitcoins meets Binance P2P**, purpose-built for India's payment rails.

---

## Why RAMP-FLOW Exists

India's crypto on/off-ramp landscape is broken:

- **CEX withdrawals** charge 1–3% spread + network fees, with 24–48h bank settlement delays
- **P2P platforms** on global exchanges have no native UPI/IMPS integration, slow dispute resolution, and zero fraud detection on Indian payment IDs
- **OTC desks** require ₹5L+ minimums and operate in regulatory grey zones
- **No platform** combines instant Indian bank settlement with institutional-grade custody, real-time dispute arbitration, and VPA fraud intelligence

**RAMP-FLOW was built to fix this.** One protocol. Instant settlement. Transparent 0.25% fee. Every trade custody-locked. Every VPA fraud-scored. Every dispute arbitrated by a Super Admin with full evidence review.

---

## How the Custody / Escrow Mechanism Works

Every P2P trade on RAMP-FLOW is protected by an **automated double-entry custody lock**. No party can cheat. No funds move without proof.

```
┌──────────────────────────────────────────────────────────────────────┐
│                        TRADE LIFECYCLE                               │
│                                                                      │
│  1. SELLER posts ad → crypto locked in custody from seller's wallet  │
│  2. BUYER accepts → order created, custody lock confirmed            │
│  3. BUYER sends INR via UPI/IMPS → marks payment as sent             │
│  4. SELLER confirms INR received → custody releases crypto to buyer  │
│  5. If dispute → Super Admin reviews evidence, arbitrates release    │
│                                                                      │
│  At NO point can either party withdraw the locked crypto.            │
│  The platform ledger is a double-entry accounting system —           │
│  every credit has a matching debit. Balances are provably correct.   │
└──────────────────────────────────────────────────────────────────────┘
```

### Key Custody Guarantees

| Guarantee | How |
|-----------|-----|
| **Funds can't disappear** | Double-entry ledger — every custody lock creates a debit from seller's available balance and a credit to the order's locked balance |
| **Seller can't run with crypto** | Crypto is locked the moment a buyer accepts the trade. The seller cannot withdraw or transfer it |
| **Buyer can't fake payment** | Seller must manually confirm INR receipt. If they don't, buyer can escalate to dispute with payment proof |
| **Disputes are fair** | Super Admin has access to full trade timeline, chat history, payment screenshots, and both parties' KYC |
| **No on-chain gas for trades** | All trades settle on the internal ledger. Blockchain is only touched for deposits and withdrawals |

---

## Core Features

### For Traders
- **P2P Marketplace** — Browse live buy/sell ads with real-time pricing, merchant ratings, and completion rates
- **Real-Time Trade Rooms** — Live order status, countdown timers, in-trade chat, and payment proof upload
- **Instant UPI & IMPS Settlement** — Pay directly from your Indian bank account. No intermediary wallets. No delays
- **Multi-Token Support** — USDT and USDC on Polygon, Tron, and Ethereum (architecture-ready for Solana)
- **Express Trade** — One-click buy/sell at best available market price
- **VPA Fraud Index** — Every UPI ID is scored against a fraud intelligence database before acceptance

### For Merchants
- **Ad Management** — Post buy/sell offers with custom pricing (fixed or floating margin), min/max limits, and payment preferences
- **Dashboard** — Track active orders, completion rate, average release time, and revenue
- **Reputation System** — Trade count, completion percentage, and average response time visible to all counterparties

### For Platform Operators
- **Admin Console** — Dedicated Vite-based admin panel for managing users, orders, disputes, and platform configuration
- **Dispute Arbitration** — Full evidence review: trade timeline, chat transcripts, payment screenshots, with one-click custody release or refund
- **KYC-Tiered Velocity Limits** — Unverified, Basic, and Full KYC tiers with different daily/monthly trade volume caps
- **Risk Engine** — Automated flagging of suspicious patterns, velocity violations, and repeat dispute offenders
- **24/7 Support Desk** — Integrated support widget accessible from user profiles

### Security & Compliance
- **Row-Level Security (RLS)** — Every database table enforced with Supabase RLS policies. Users can only access their own data
- **VPA Fraud Scoring** — UPI Virtual Payment Addresses are cross-checked against known fraud databases
- **Multi-Sig Cold Vaults** — Architecture designed for 3-tier vault hierarchy (Hot → Warm → Cold) with multi-signature authorization
- **KYC Integration Points** — Pluggable KYC provider interface with velocity controls per tier
- **Zero Trust Architecture** — No client-side trust. Every action validated server-side with RLS + API validation

---

## Architecture

RAMP-FLOW is a **Turborepo monorepo** with clean domain separation:

```
rampflow_p2p/
├── apps/
│   ├── web/                  # Next.js 16 — P2P trading web app (mobile-first)
│   └── admin/                # Vite — Admin console for operations
│
├── packages/
│   ├── api/                  # Typed Supabase client & request helpers
│   ├── config/               # Environment config, token/network matrix, logger
│   ├── custody/              # Custody lock/release engine, vault interfaces
│   ├── disputes/             # Dispute lifecycle, evidence handling, arbitration
│   ├── ledger/               # Double-entry accounting, balance engine
│   ├── marketplace/          # Ad CRUD, pricing engine, merchant profiles
│   ├── orders/               # Order state machine, trade lifecycle
│   ├── risk/                 # KYC tiers, velocity limits, fraud detection
│   ├── testing/              # Shared test fixtures & factories
│   ├── transfers/            # Deposit/withdrawal processing, sweeper daemon
│   ├── types/                # Shared TypeScript domain types
│   ├── ui/                   # Design tokens, shared components
│   ├── validation/           # Zod schemas for all domain entities
│   └── admin-core/           # Admin domain logic & RPC helpers
│
├── supabase/
│   └── migrations/           # 10 sequential migrations (schema → RLS → ledger → orders → risk)
│
├── docs/
│   └── CUSTODIAL_ARCHITECTURE_AND_CRYPTO_PIPELINE.md
│
└── .github/                  # CI/CD workflows
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16.4.6, React, TypeScript, Tailwind CSS |
| **Admin** | Vite, React, TypeScript, Tailwind CSS |
| **Backend** | Supabase (PostgreSQL + Auth + Storage + Edge Functions) |
| **Database** | PostgreSQL with 13 sequential migrations, full RLS |
| **Monorepo** | Turborepo with npm workspaces |
| **Testing** | Vitest — 14 suites, 51 tests |
| **Type Safety** | TypeScript strict mode, Zod runtime validation |
| **Styling** | Tailwind CSS with custom design tokens |

---

## Database Schema

13 migration files build the complete schema:

| Migration | Purpose |
|-----------|---------|
| `initial_schema` | Core tables — users, profiles, wallets |
| `auth_sessions_rls` | Authentication sessions & RLS policies |
| `catalog_and_provider_events` | Token catalog, network providers, event sourcing |
| `ledger_and_balance_engine` | Double-entry journal, balance snapshots, audit trail |
| `marketplace_and_ads` | Merchant ads, pricing rules, ad lifecycle |
| `p2p_orders_and_escrow` | Order state machine, custody locks, trade lifecycle |
| `disputes_and_evidence` | Dispute creation, evidence upload, arbitration verdicts |
| `withdrawals_and_deposits` | On-chain deposit detection, withdrawal requests, sweeper |
| `admin_console_rpcs` | Admin RPC functions for dashboard, user management |
| `risk_kyc_and_controls` | KYC tiers, velocity limits, risk flags, fraud index |
| `order_creation_idempotency` | Replay-safe order creation and per-user idempotency keys |
| `order_request_table_rls` | Prevents direct client access to private order request records |
| `order_request_grants` | Restricts request-table access to the privileged RPC |

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 20.0.0
- **npm** ≥ 9
- **Supabase CLI** (for local development with migrations)

### Install & Run

```bash
# Clone the repository
git clone https://github.com/Ramakrishna61505/Ramp-Flow-p2p.git
cd Ramp-Flow-p2p

# Install all dependencies (workspaces auto-linked)
npm install

# Start the web app (Next.js dev server)
npm run dev:web

# Start the admin console
npm run dev:admin
```

### Local Supabase Database

Install and start Docker Desktop first. On Windows, Docker Desktop should use the WSL 2 backend. From the repository root:

```bash
# Create supabase/config.jsonc if it does not exist yet
npx supabase init

# Start the local Supabase services and apply migrations
npx supabase start

# Check local service URLs and confirm migration history
npx supabase status
npx supabase migration list

# Check the local schema
npx supabase db lint --fail-on warning

# Run local PostgreSQL integration tests (pgTAP)
npx supabase test db
```

The local database is available at `postgresql://postgres:postgres@127.0.0.1:54322/postgres`; Supabase Studio is at `http://127.0.0.1:54323`. Local email messages are captured by Mailpit at `http://127.0.0.1:54324`. The local auth config sends a six-digit OTP email and redirects to the web app on port 5173.

For web email-OTP authentication, create `apps/web/.env.local` with the local API URL and the **anon/public** key shown by `npx supabase status`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<local anon key>
```

Never use the `service_role` key in a browser environment. Restart `npm run dev:web` after changing this file. OTP emails from the local stack can be read in Mailpit. This browser-auth setup is for local testing; production deployment still requires a reviewed server-side session/cookie design and production-specific configuration.

For the admin console, create `apps/admin/.env.local` with the same local API URL and **anon/public** key:

```dotenv
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<local anon key>
```

The local Supabase config enables mandatory authenticator-app TOTP for admins and allows the admin redirect on port 5174. After changing Supabase Auth config, restart the local services without resetting the database:

```powershell
npx supabase stop
npx supabase start
```

To grant the first local Super Admin, use the UUID of an existing local Auth user that already has a profile. This bootstrap script only targets the named local Docker database, refuses to modify existing memberships, and refuses to create a second active Super Admin:

```powershell
.\scripts\bootstrap-local-super-admin.ps1 -UserId <local-auth-user-uuid>
```

Copy the UUID from the user row in the local Supabase Studio Authentication → Users page. The script does not read or change the user's password.

Sign in to the admin app at `http://localhost:5174` and enroll TOTP when prompted. Never put a service-role key in either app's `.env.local`; the admin invitation function keeps that key server-side.

To discard local database contents and replay all migrations from scratch, use:

```bash
npx supabase db reset --no-seed
```

This reset is destructive to the local database. Do not pass `--remote`, link this development workspace to a hosted project, or use these instructions against production. The repository currently has no SQL seed file, so local test data must be added separately.

### Quality Commands

```bash
# TypeScript type checking across all workspaces
npm run typecheck

# Run all tests (Vitest)
npm test

# Lint (ESLint 9 flat config)
npm run lint

# Format check (Prettier)
npm run format:check

# Production build
npm run build
```

---

## Platform Economics

| Metric | Value |
|--------|-------|
| **Platform Fee** | 0.25% flat per trade |
| **Spreads** | Zero — price set by merchants |
| **Settlement** | Instant via UPI / IMPS |
| **Min Trade** | Merchant-defined per ad |
| **Supported Tokens** | USDT, USDC |
| **Supported Networks** | Polygon, Tron, Ethereum |
| **Target Market** | India |

---

## Roadmap

- [ ] **On-chain deposit/withdrawal engine** — Automated sweeper daemon with gas station treasury
- [ ] **Multi-network support** — Solana, Arbitrum, Optimism
- [ ] **Mobile app** — React Native / Expo build from shared packages
- [ ] **Advanced KYC** — Aadhaar-based e-KYC with DigiLocker integration
- [ ] **Merchant API** — RESTful API for programmatic ad management and trade execution
- [ ] **Fiat settlement analytics** — UTR tracking, payment reconciliation dashboard
- [ ] **Multi-sig vault implementation** — Hardware security module (HSM) integration for cold storage

---

## Documentation

- [`docs/CUSTODIAL_ARCHITECTURE_AND_CRYPTO_PIPELINE.md`](docs/CUSTODIAL_ARCHITECTURE_AND_CRYPTO_PIPELINE.md) — Complete custodial wallet architecture, on-chain processing guide, vault hierarchy, and sweeper design

---

## Contributing

This is a private repository. Contact the maintainer for access and contribution guidelines.

---

## License

**Private & Proprietary.** All rights reserved.

---

<p align="center">
  <strong>Built for India. Built for speed. Built to never lose a single rupee.</strong>
</p>
