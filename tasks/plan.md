# RampFlow India P2P Production Readiness Plan

## Overview

The near-term goal is a complete, end-to-end P2P application that runs locally against a persistent development database and can be exercised with simulated custody and test data. Users trade USDT/USDC offers for INR directly with one another; the app models escrow, payment confirmation, release, cancellation, and disputes. It must not access real wallets, broadcast transactions, collect real INR, or be deployed publicly in this phase.

After the local app passes the agreed extreme tests, the owner will handle legal approvals and custody-provider selection. Provider integration, public deployment, and any real-money activation are later, separately gated work. Passing simulations alone does not prove a system can safely handle real funds.

## Current Codebase Baseline

- Supabase migrations define profiles, admin memberships, fee configuration, P2P orders, escrow, and a double-entry ledger.
- Web authentication and order creation still include demo/localStorage behavior. Admin role and step-up controls are client-controlled, and admin fee changes use in-memory state.
- The database fee RPC exists, but its re-authentication argument is client supplied. Fee quoting also has hard-coded fallback rates.
- Orders snapshot both buyer and seller fees, while the current settlement path only collects the buyer fee. Order-level idempotency is incomplete.
- The custody implementation is mock-only. The provider webhook handler does not yet verify and persist real provider events.
- Existing schema/migrations and architecture documentation are starting points only; their application to a Supabase project has not been verified.

Relevant starting points:

- `apps/web/src/lib/useAuth.ts`
- `apps/web/src/app/auth/page.tsx`
- `apps/web/src/components/WidgetCard.tsx`
- `apps/admin/src/main.tsx`
- `packages/admin-core/src/index.ts`
- `packages/api/src/auth.ts`
- `supabase/migrations/`
- `supabase/functions/provider-webhook/index.ts`
- `packages/custody/`
- `packages/ledger/`
- `packages/orders/`
- `docs/CUSTODIAL_ARCHITECTURE_AND_CRYPTO_PIPELINE.md`

## Working Assumptions and Guardrails

These are working assumptions for the local/test application, not approved business or legal decisions:

1. RampFlow connects users to buy/sell USDT and USDC for INR; INR is transferred between the users, not held by the app in the local/test phase.
2. Until a custody provider is selected, use a clearly labeled simulator with synthetic balances, synthetic payment methods, and deterministic test events only.
3. Use local Supabase/PostgreSQL for persistence and test RLS/RPC behavior. Do not connect this phase to a production project or publicly deploy it.
4. The local app should exercise the complete customer/admin P2P workflow: authentication, ads, quotes, fee settings, orders, escrow ledger, disputes, and operations.
5. Keep seller fees disabled at zero until the fee payer, asset, reservation, rounding, and refund rules are approved. Do not claim a fee is collected unless the ledger actually collects it.
6. Do not silently use fallback fee rates. If there is no active test fee configuration, quoting and order creation must fail closed with an actionable error.
7. A 500 bps per-side ceiling was discussed as a possible technical guardrail, but it is not approved. Set fee bounds before enforcing them in a migration.
8. Real-money capability, provider secrets, actual payment details, chain broadcast, public deployment, and production database changes are out of scope until later approval gates.
9. Never expose a Supabase service-role key or provider secret to either frontend.

## Dependency Map

```text
Local product rules and test model
        |
        +--> Local persistent auth, roles, simulated KYC
        |
        +--> Database/RLS/RPC contract and approved test fee policy
                    |
                    +--> Authenticated marketplace and order APIs
                    |          |
                    |          +--> Web and admin flows using test data
                    |
                    +--> Escrow ledger and simulated settlement
                               |
                               +--> Extreme tests and local readiness sign-off
                                          |
                                          +--> Owner legal work and provider selection
                                                     |
                                                     +--> Provider integration, staging, launch gates
```

Database invariants and permission boundaries must be designed before UI wiring. The simulator must be technically unable to send real transactions. Provider integration must not bypass ledger or order-state controls.

## Phase 0 — Local Product and Test-Flow Definition

**Goal:** Specify the app behavior that can be built and tested without real funds.

**Work**

- Write the end-to-end flows for onboarding, KYC, ads, quote, order, escrow lock, INR payment, seller confirmation, completion, cancellation, expiry, dispute, appeal, refund, and withdrawal.
- Record the confirmed product boundary: India-focused P2P USDT/USDC-for-INR, where users settle INR with each other and the app models crypto escrow.
- Define development-only assets/networks, test users, fake payment methods, synthetic balances, mock KYC outcomes, fee payer/rounding, timers, status transitions, and dispute outcomes.
- Decide which local admin controls must work end-to-end; label anything still simulated.
- Record unresolved production decisions (custody model/provider, live KYC/risk vendors, fee cap, production hosting/region) without blocking local simulation.

**Acceptance gate**

- A complete local user journey and its state transitions are documented.
- Test data and simulator behavior are clearly distinguished from real funds and real payment evidence.
- Open provider/legal decisions are recorded as post-test launch gates.

**Dependencies:** None.

## Phase 1 — Local Architecture and Persistent Development Environment

**Goal:** Make the application persistent and reproducible locally, with no production connection.

**Work**

- Inventory existing migrations, RLS policies, security-definer RPCs, browser code paths, mock providers, and all localStorage/in-memory financial state.
- Configure a disposable local Supabase/PostgreSQL environment for migrations, auth, RPC, and RLS tests. Keep production credentials and projects out of this phase.
- Define typed request/response and error contracts for authentication, admin actions, fee configuration, ads, quotes, orders, disputes, and provider callbacks.
- Define test-only data classification and access rules; ensure seeded identities, bank/UPI details, and evidence are synthetic.
- Establish repeatable local setup, migration validation, test seeds, and reset procedures.

**Acceptance gate**

- A fresh developer environment can start the app and database from documented commands.
- Local financial state persists across application restarts and can be reset deterministically.
- No local configuration can accidentally point at a production database or real custody provider.
- API contracts have consistent validation and error semantics.

**Dependencies:** Phase 0.

## Phase 2 — Identity, Authorization, and Admin Controls

**Goal:** Replace demo identity and client-trusted permissions with verified authentication and server-enforced authorization.

**Progress:** Customer email-OTP authentication, profile initialization, wallet-name claiming, session registration, account-status gating, and sign-out are implemented and exercised against local Supabase. The browser email request and protected-route redirect were checked. Full OTP submission through the browser automation tool remains unverified; Phase 2 overall is still in progress pending admin auth/MFA and RLS verification.

**Work**

- Replace localStorage demo sign-in and fixed OTP behavior with the approved Supabase Auth flow and a real profile-initialization process.
- Use secure, bounded sessions; prefer HttpOnly/Secure/SameSite cookies for server-rendered web paths. Do not persist auth tokens in client-accessible localStorage.
- Enforce account ownership and status on every protected RPC/API call; test cross-user access denial.
- Resolve admin membership from the database, never from a role selector in the UI.
- Require database-verifiable MFA/step-up for sensitive actions. Remove client-supplied booleans as authorization evidence.
- Add admin invitation, revocation, session termination, recovery, and audit procedures.
- Keep unsupported admin features disabled or explicitly labeled as non-production until they are connected to real persisted controls.

**Acceptance gate**

- A new account cannot bypass the actual verification flow.
- Unauthorized and revoked users cannot read or mutate protected resources.
- Sensitive admin actions fail without an active server-recognized role and recent MFA.
- No service-role credentials or sensitive auth values are exposed to the client.

**Dependencies:** Phases 0–1.

## Phase 3 — Persistent Fees and Marketplace

**Goal:** Make one approved fee configuration the source of truth for both admin and user trade flows.

**Work**

- Harden the fee schema and RPC: validate integer bounds, serialize concurrent updates, ensure a single active configuration per applicable asset/network, and record actor, reason, before-state, after-state, and effective time.
- Remove hard-coded quote fallbacks. Reject quotes if an active fee schedule is absent or invalid.
- Connect admin fee reads/writes to authenticated RPCs and show confirmed persisted values only after the database succeeds.
- Connect ad listing, creation, update, and quote generation to server-authoritative APIs/RPCs; validate price, quantity, limits, payment methods, and account eligibility at the boundary.
- Define public/private payment-detail rules. Reveal only the minimum necessary payment details to the matched order participants.

**Acceptance gate**

- An approved fee change is visible to both admin and the next quote without localStorage, reload hacks, or deployment.
- Existing orders retain their immutable fee snapshots when future rates change.
- A failed database write is visibly an error, never a success message.
- Concurrent fee changes cannot leave multiple active rates.

**Dependencies:** Phases 0–2.

## Phase 4 — Order State Machine and Escrow Ledger

**Goal:** Make P2P order creation and settlement durable, atomic, and safe under retries and races.

**Work**

- Define allowed order-state transitions and actor permissions in a reviewed state machine.
- Create orders atomically with ad inventory reservation, fee snapshot, escrow lock, timeline event, and notification/outbox record.
- Persist an idempotency key and request fingerprint for order creation. Same key/same payload replays the original result; same key/different payload is rejected.
- Make payment-claim and seller-confirmation operations retry-safe and idempotent. Persist settlement intent before external side effects.
- Enforce double-entry balance invariants in PostgreSQL transactions; retain immutable ledger journals and prohibit direct client writes to balances, escrow, and ledger tables.
- Define seller-fee behavior before enabling any non-zero seller fee.
- Replace mock local order histories with database-backed queries; avoid treating client-calculated amounts or statuses as authoritative.

**Acceptance gate**

- Order, inventory, escrow, event, and ledger mutations commit or roll back as one database operation.
- No buyer/seller can perform another user’s transition.
- Duplicate and concurrent requests never duplicate orders, escrow locks, ledger journals, or fee collection.
- Every completed/cancelled/refunded order reconciles to its ledger entries and escrow state.

**Dependencies:** Phases 0–3.

## Phase 5 — Complete Local Operations with Simulated Custody

**Goal:** Exercise deposits, withdrawals, escrow, and operations realistically without connecting to a provider.

**Work**

- Implement deterministic simulator operations behind the existing custody abstraction; every result must carry an unmistakable simulated/test marker.
- Exercise deposit, withdrawal, confirmation-delay, failure, duplicate-event, invalid-signature, timeout, and unknown-outcome scenarios with synthetic data.
- Keep simulated provider events idempotent and verify database ledger reconciliation.
- Ensure app startup and build configuration reject simulated custody in production and expose no route capable of chain broadcast.
- Build local operator screens for reconciliation exceptions, risk holds, disputed orders, and trading pause behavior.

**Acceptance gate**

- Simulator events cannot move real assets or send external transactions.
- Invalid/replayed simulated events cause no duplicate financial effect.
- Simulated custody balances, database ledger, and user projections reconcile with no unexplained variance.
- Failure, delay, retry, and unknown-outcome scenarios have deterministic tests.

**Dependencies:** Phases 0–4.

## Phase 6 — Simulated KYC, Risk, Disputes, and Support

**Goal:** Make the complete workflow testable while real KYC/risk vendors and legal policy remain pending.

**Work**

- Implement test-only KYC states and seeded risk scenarios; do not imply that mock verification is real identity verification.
- Add configurable test limits and monitoring for account velocity, repeated failures, suspicious counterparties, payment disputes, and withdrawals.
- Implement dispute intake, synthetic evidence, access controls, review queues, reasoned decisions, appeals, and ledger-safe refunds/releases.
- Separate support, compliance, and super-admin permissions; require multi-person review for defined high-risk actions.
- Add user-visible order timelines, notifications, cancellation rules, support contact paths, and safety education.

**Acceptance gate**

- Simulated KYC cannot unlock real-money or provider actions.
- Evidence and payment details are visible only to authorized participants and reviewers.
- Every restricted action and dispute decision is attributable and auditable.
- Risk holds cannot be bypassed by UI state or direct table writes.

**Dependencies:** Phases 0–5.

## Phase 7 — Extreme Local Testing and App Readiness Review

**Goal:** Prove the local application and financial invariants under simulated failure and load before provider selection or public deployment.

**Required test layers**

- Unit tests: fee math/rounding, state transitions, permissions, risk rules, and error mapping.
- Database integration tests: RLS, RPC authorization, transaction rollback, unique constraints, audit writes, and ledger balancing.
- Concurrency tests: at least 100 concurrent requests using the same order idempotency key produce exactly one order/escrow lock; at least 100 distinct buyers competing for finite ad inventory never oversell it; repeated concurrent settlement requests produce one settlement journal.
- Simulator event tests: invalid signatures, malformed payloads, duplicate/replayed/out-of-order events, timeouts, and unknown outcomes.
- End-to-end tests: signup/verification, admin MFA, fee update to quote, order creation, payment claim, settlement, dispute, refund, and account restriction.
- Resilience tests: database/provider outage, retry storms, process restart, migration rollback/forward recovery, backup restore, and ledger reconciliation.
- Load/soak tests: at least 3× the forecast pilot peak for a sustained run; agree on p95 latency and error-rate thresholds from the actual deployment region and pilot estimate before sign-off.
- Accessibility, mobile, browser compatibility, dependency audit, security headers, rate limits, and privacy review.
- Independent security review is required before public deployment; this phase may identify findings for the owner to resolve before selecting a provider.

**Hard acceptance criteria**

- Zero duplicate financial effects and zero oversold inventory in the defined concurrency suite.
- Zero ledger imbalance and zero unexplained reconciliation differences across all generated test events.
- Zero unauthorized data access in the RLS/IDOR test suite.
- No unresolved critical/high security findings; accepted residual risks have an owner and mitigation date.
- Backup restore and incident runbooks are exercised, not merely documented.

**Dependencies:** Phases 0–6. Do not proceed to provider integration or public deployment if any hard criterion fails.

## Phase 8 — Owner’s Post-Test Legal and Provider Decisions

**Goal:** After local readiness is demonstrated, the owner handles the required approvals and chooses a provider before any public deployment.

**Work**

- Obtain qualified legal/compliance review for the actual entity and complete funds flow; record conditions and required controls.
- Select and contract with the custody provider; confirm networks, wallet model, key controls, sandbox/testnet access, webhook contract, support, and recovery.
- Select any real KYC, risk, communications, or payment partners required by the approved model.
- Approve production fee rules, privacy/retention, user limits, support coverage, SLOs, and recovery targets.

**Acceptance gate**

- No unresolved provider, legal, security, or operating-model decision remains for the selected launch scope.
- Provider contracts/specifications and required credentials are available through approved secure channels (never chat/source control).
- Phase 9 remains blocked until this gate passes.

**Dependencies:** Phases 0–7.

## Phase 9 — Provider Integration, Staging, and Gated Launch (Future Scope)

**Goal:** Integrate the selected provider and prepare a controlled deployment only after Phase 8 approval.

**Work**

- Implement the provider adapter and raw-body webhook verification; persist event identity before processing and enforce replay safety.
- Run provider sandbox/testnet deposits, escrow releases, withdrawals, failures, retries, and balance reconciliation.
- Provision isolated staging and production infrastructure with least privilege, secret management, TLS, CSP/security headers, restricted origins, shared rate limiting, redacted logs, alerts, backups/PITR, and restore procedures.
- Complete independent security/penetration review and operational drills for provider outage, compromised admin, fraud surge, ledger mismatch, credential rotation, and pausing new orders safely.
- Run a limited pilot only after explicit written authorization. Real-money activation requires a separate product, legal/compliance, custody, security, and operations sign-off.

**Acceptance gate**

- Invalid signatures and replays have no duplicate financial effect; provider and internal ledger reconcile with zero unexplained variance.
- Staging smoke, concurrency, recovery, and support drills pass.
- No unresolved critical/high security findings remain.
- Public deployment and real-money activation remain separate, explicit approvals.

**Dependencies:** Phases 0–8.

## Open Decisions

Record explicit decisions before the dependent phase starts:

1. Custody provider and final key-control model. **Current phase:** simulator only.
2. Supported production assets/networks and deposit/withdrawal availability.
3. Authentication method and real KYC/risk providers. **Current phase:** local/test identities only.
4. Fee payer, seller-fee semantics, fee cap, rounding, and treatment of existing orders after a fee change.
5. Pilot scope, expected peak concurrency, support coverage, latency target, and disaster-recovery targets.
6. Production hosting/region and whether the existing Supabase design is the source of truth.
7. Legal/compliance conditions for the actual entity and direct user-to-user INR flow. **Owner work after local app validation.**

## Execution Rules

- Implement one vertical slice at a time; each slice includes migration, API contract, UI, tests, and operational notes as applicable.
- Review every financial schema/RPC change before applying it to any shared environment.
- Test migrations on a disposable local database, then staging; never use production as a test environment.
- Do not request or commit secrets. Do not expose service-role keys to the browser.
- Do not enable live provider credentials, real-money flags, public deployment, or real payment details as part of local app verification.
- The simulator must fail closed outside local/test environments and must never broadcast or custody real assets.
- Passing local tests is evidence for application behavior only; it is not evidence that a provider, bank/UPI flow, legal model, or live financial operation is production-ready.
- Update this plan and the task checklist when a decision changes scope or introduces a new external provider.
