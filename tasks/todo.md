# RampFlow Production Readiness Task Checklist

Source of truth: [`plan.md`](./plan.md). Completed tasks reflect work verified in the local test environment.

## Current status

- **Phase 2.1 — Customer auth:** Implemented and exercised against local Supabase. The browser email-code request and protected-route redirect were verified; OTP verification, profile initialization, wallet-name claim, session registration, and sign-out passed through the local API.
- **Phase 2 overall:** In progress. Admin auth/MFA (2.2) and RLS verification (2.3) remain pending. Full OTP submission through the browser automation tool was not verified.

## Phase 0 — Local Product and Test-Flow Definition

- [ ] **0.1 Define local P2P flow** — Document USDT/USDC-for-INR order, synthetic escrow, direct user-to-user INR confirmation, cancellation, dispute, and refund behavior. **Depends on:** none.
- [ ] **0.2 Define test fee/risk rules** — Specify temporary test fee settings, seller-fee disabled state, rounding, test limits, and synthetic account scenarios. **Depends on:** 0.1.
- [ ] **0.3 Approve threat model and abuse cases** — Map account takeover, fake payment claims, merchant fraud, IDOR, admin takeover, replay, and ledger manipulation. **Depends on:** 0.1.

## Phase 1 — Local Architecture and Persistent Development Environment

- [ ] **1.1 Inventory demo paths and database contracts** — Map localStorage/in-memory state, Supabase migrations/RLS/RPCs, and current callers. **Depends on:** 0.1.
- [ ] **1.2 Define local API/data contracts** — Specify typed auth, admin, fee, marketplace, order, dispute, and simulator APIs plus error handling. **Depends on:** 0.1, 1.1.
- [ ] **1.3 Establish disposable local database environment** — Configure repeatable migration/test seeds and resets without any production connection. **Depends on:** 1.2.

## Phase 2 — Identity, Authorization, and Admin Controls

- [x] **2.1 Replace demo customer auth** — Implement local Supabase Auth/profile/session flows; remove fixed OTP and localStorage identity. **Verified:** local OTP, profile initialization, wallet-name claim, session registration, and sign-out; browser request and protected-route redirect. **Depends on:** 1.2, 1.3.
- [ ] **2.2 Secure admin auth and MFA** — Resolve admin roles from the database, require server-verifiable MFA for sensitive actions, and remove client role/reauth trust. **Depends on:** 2.1.
- [ ] **2.3 Verify RLS and account restrictions** — Add tests for anonymous access, cross-user access, revoked sessions, banned accounts, and admin role boundaries. **Depends on:** 2.1, 2.2, 1.3.

## Phase 3 — Persistent Fees and Marketplace

- [ ] **3.1 Approve fee policy and constraints** — Decide buyer/seller payer rules, zero-fee behavior, rounding, maximums, and effective-time semantics. **Depends on:** 0.1, 0.2.
- [ ] **3.2 Harden fee configuration migration/RPC** — Enforce active-config uniqueness, transactional audited changes, MFA authorization, and fail-closed quote behavior. **Depends on:** 2.2, 3.1, 1.3.
- [ ] **3.3 Connect admin fee controls to Supabase** — Read and update persisted values; show success only after confirmed database commit. **Depends on:** 3.2.
- [ ] **3.4 Connect marketplace ads and quotes** — Use authoritative database APIs for listing, validation, pricing, and fee snapshots. **Depends on:** 3.2.

## Phase 4 — Order State Machine and Escrow Ledger

- [ ] **4.1 Specify order transitions and idempotency contract** — Define allowed actors/states, stable keys, payload mismatch behavior, and retry outcomes. **Depends on:** 0.1, 3.1.
- [ ] **4.2 Implement atomic order creation** — Persist request idempotency and atomically reserve inventory, snapshot fees, lock escrow, and emit event/outbox records. **Depends on:** 4.1, 3.4, 1.3.
- [ ] **4.3 Implement retry-safe payment and settlement RPCs** — Ensure payment claims, releases, cancellations, and refunds cannot double-apply ledger effects. **Depends on:** 4.2.
- [ ] **4.4 Connect web order lifecycle and history** — Replace localStorage orders/statuses with authenticated database-backed flows. **Depends on:** 4.2, 4.3.

## Phase 5 — Complete Local Operations with Simulated Custody

- [ ] **5.1 Complete simulator behind custody boundary** — Exercise synthetic deposits/withdrawals and mark all outputs as simulated; prevent external transaction calls. **Depends on:** 4.3.
- [ ] **5.2 Simulate provider events and failures** — Test delayed, duplicated, invalid, timed-out, and unknown events with deterministic replay behavior. **Depends on:** 5.1.
- [ ] **5.3 Reconcile simulated custody and ledger** — Detect and surface mismatches without silently adjusting balances. **Depends on:** 5.1, 5.2.

## Phase 6 — Simulated KYC, Risk, Disputes, and Support

- [ ] **6.1 Add simulated KYC/risk scenarios** — Exercise verified, pending, rejected, restricted, and risk-held states without representing them as real verification. **Depends on:** 2.1.
- [ ] **6.2 Implement dispute/evidence operations** — Add synthetic evidence, access-controlled review/appeal, audit trail, and ledger-safe resolution. **Depends on:** 4.3, 6.1.
- [ ] **6.3 Complete local operator workflows** — Test support queues, account restrictions, reconciliation exceptions, and the trading pause control. **Depends on:** 5.3, 6.2.

## Phase 7 — Extreme Local Testing and App Readiness Review

- [ ] **7.1 Build database and financial invariant suite** — Test RLS, 100-way idempotency, oversell prevention, balanced journals, refunds, and reconciliation. **Depends on:** Phases 2–6.
- [ ] **7.2 Run simulator failure/recovery tests** — Test invalid events, replay, timeouts, process restarts, local DB restore, and ledger reconciliation. **Depends on:** 5.2, 5.3.
- [ ] **7.3 Run load/soak and browser end-to-end tests** — Test at 3× forecast pilot peak after defining SLOs; verify customer/admin journeys on supported browsers/devices. **Depends on:** 7.1, 7.2.
- [ ] **7.4 Complete local app readiness review** — Resolve test/security findings and document what remains provider/legal dependent. **Depends on:** 7.1–7.3.

## Phase 8 — Owner’s Post-Test Legal and Provider Decisions

- [ ] **8.1 Complete owner-led legal/compliance review** — Record approvals and conditions for the actual entity and funds flow. **Depends on:** 7.4.
- [ ] **8.2 Select custody and required service providers** — Approve provider, assets/networks, sandbox access, key controls, webhook contract, and recovery procedures. **Depends on:** 7.4.
- [ ] **8.3 Approve launch policies and operational targets** — Set fee policy, limits, support coverage, SLOs, and recovery objectives. **Depends on:** 8.1, 8.2.

## Phase 9 — Provider Integration, Staging, and Gated Launch (Future)

- [ ] **9.1 Integrate selected provider** — Implement signed webhooks, idempotent operations, testnet deposits/withdrawals, and reconciliation. **Depends on:** 8.2, 8.3.
- [ ] **9.2 Harden and validate staging/production infrastructure** — Configure least privilege, secrets, TLS, security headers, monitoring, backups, restore, and runbooks. **Depends on:** 9.1.
- [ ] **9.3 Complete independent security and operational review** — Resolve critical/high findings and pass incident/recovery drills. **Depends on:** 9.1, 9.2.
- [ ] **9.4 Obtain separate public deployment/real-money approval** — Keep real-money mode disabled until written product, legal/compliance, custody, security, and operations approval. **Depends on:** 9.3.

## Checkpoints

- [ ] **Checkpoint A — Scope approved:** Phase 0 gates and fund-flow diagram approved.
- [ ] **Checkpoint B — Safe foundation:** Phases 1–2 pass; no demo identity or client-trusted authorization remains on protected flows.
- [ ] **Checkpoint C — Database-backed P2P:** Phases 3–4 pass; fee synchronization and idempotent settlement verified in a disposable database.
- [ ] **Checkpoint D — Complete local simulator:** Phases 5–6 pass; all customer/admin workflows work with synthetic data only.
- [ ] **Checkpoint E — Extreme test sign-off:** Phase 7 hard criteria pass; no duplicate financial effects, oversells, ledger drift, or unauthorized reads/writes.
- [ ] **Checkpoint F — Post-test owner decisions:** Phase 8 legal/compliance and provider decisions are completed; no real-money activity yet.
- [ ] **Checkpoint G — Future launch gate:** Phase 9 staging, provider, security, and operations evidence is approved before any public deployment or real-money activation.
