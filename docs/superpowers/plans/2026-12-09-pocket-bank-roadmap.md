# Pocket Bank Roadmap

> **For agentic workers:** this is the umbrella plan. Each milestone has its own task-by-task plan file (listed below). REQUIRED SUB-SKILL for those: superpowers:executing-plans (native, in this session), with the explain-before-commit routine in [section 5](#5-the-explain-before-commit-routine).

**Goal:** Build Pocket Bank, a small but realistic digital bank (React Native app, Spring Boot API, Next.js admin portal), one milestone at a time, so that every part maps to the Senior Mobile Application Developer job description and can be explained in an interview.

**Architecture:** One monorepo. The mobile app talks over pinned HTTPS to a Spring Boot API, which is the only thing that touches MySQL. Staff use a Next.js portal that calls the API from the server side. Everything runs locally in Docker Compose, and on a local Kubernetes cluster in Milestone 5.

**Tech Stack:** Expo (React Native, New Architecture, TypeScript) · Expo Router · TanStack Query · Zustand · React Hook Form + Zod · FlashList · Spring Boot 4 · Java 21 · Maven Wrapper · Spring Security (JWT, ES256) · Spring Data JPA · Flyway · MySQL 8.4 LTS · springdoc-openapi · Next.js (App Router) · Docker Compose · Caddy + mkcert · kind + Kustomize · GitHub Actions · JUnit 5 · Testcontainers · Jest · React Native Testing Library · Maestro · JMeter · MobSF · OWASP ZAP.

**Spec:** [`docs/superpowers/specs/2026-12-09-pocket-bank-design.md`](../specs/2026-12-09-pocket-bank-design.md) (approved 9 Dec 2026). Read it before any milestone plan.

---

## 1. Plan files

| Milestone | Plan | Status |
|---|---|---|
| All | This roadmap | Ready |
| All | [`docs/api/README.md`](../../api/README.md): every endpoint with request and response examples | Ready (contract written before code) |
| M0 Foundations | [`2026-12-09-m0-foundations.md`](2026-12-09-m0-foundations.md) | Ready |
| M1 Core banking | [`2026-12-09-m1-core-banking.md`](2026-12-09-m1-core-banking.md) | Ready |
| M2 Banking security | `m2-banking-security.md` | Written when M1 is merged |
| M3 Transfers | `m3-transfers.md` | Written when M2 is merged |
| M4 Testing like a bank | `m4-testing.md` | Written when M3 is merged |
| M5 Delivery | `m5-delivery.md` | Written when M4 is merged |

Why later plans wait: each depends on real names and versions chosen in the milestone before. Writing them now would mean guessing and rewriting.

---

## 2. Architecture in one page

```mermaid
flowchart LR
  subgraph Phone
    APP["Expo app<br/>(TypeScript)"] --- MOD["pocket-security<br/>Swift + Kotlin"]
  end
  APP -- "HTTPS, pinned" --> CADDY["Caddy<br/>TLS proxy"]
  CADDY --> API["Spring Boot API<br/>/api/v1, /admin/v1"]
  ADMIN["Next.js admin<br/>(server-side calls)"] --> API
  API --> DB[("MySQL 8.4")]
```

**Backend layering (inside every feature package):**

```
Controller  → reads HTTP, validates DTOs, no business rules
Service     → business rules, @Transactional boundary
Repository  → Spring Data JPA, no rules
Entity      → maps a table; never returned from a controller
DTO         → Java record for request/response JSON
```

**Mobile layering:**

```
src/app/        screens (Expo Router). Thin: layout + calling hooks
src/features/   hooks + components per feature (auth, accounts, transfers, settings)
src/lib/        cross-cutting: api client, session, money, security
src/ui/         design tokens + shared components
modules/        native code (pocket-security)
```

Full explanation of each box: spec sections 5, 8, 9, 10.

---

## 3. Conventions

| Area | Convention |
|---|---|
| Java package root | `com.pocketbank` |
| Backend packages | by feature: `auth`, `customer`, `device`, `account`, `transfer`, `admin`, `audit`, `common` |
| API paths | `/api/v1/...` customers, `/admin/v1/...` staff, `/api/v1/dev/...` and `/admin/v1/dev/...` dev profile only |
| JSON | `camelCase` keys; money as **strings** with 2 decimals (`"1250.75"`); timestamps ISO-8601 **UTC** (`"2026-12-09T03:15:00Z"`); IDs as UUID strings |
| Errors | RFC 9457 Problem Details + `code` + `correlationId` (see API reference) |
| Headers | `X-Correlation-Id` on every request and response; `Idempotency-Key` on money-moving POSTs; `Authorization: Bearer <jwt>` |
| Database | `snake_case` tables and columns; plural table names; every change is a new Flyway file `V<n>__<what>.sql`; never edit an applied migration |
| Money | `DECIMAL(19,2)` in MySQL, `BigDecimal` in Java (scale 2, `RoundingMode.HALF_EVEN` only when rounding is unavoidable), `string` in TypeScript; never `float`/`double`/`number` arithmetic |
| Time | Stored and sent in UTC; shown in `Asia/Kuala_Lumpur` |
| Mobile files | Components `PascalCase.tsx`, hooks `useThing.ts`, tests next to the file as `Thing.test.tsx` |
| Branches | `m<n>-<name>` per milestone, merged to `main` by pull request |
| Commits | Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`, `ci:`; one idea per commit |
| Secrets | Only in git-ignored `.env` / `backend/.secrets/`; `.env.example` committed with fake values |

---

## 4. Best practices used, and why

Every explanation before a commit names the practice in use. This table is the master list, so the same reasoning is said the same way every time.

| # | Practice | Why it's best practice (what goes wrong without it) |
|---|---|---|
| BP1 | **Test first (TDD): write a failing test, then the code** | Proves the test can fail, so a passing test means something. Without it, tests often pass by accident and never catch the bug they were written for. |
| BP2 | **Small commits, one idea each** | Easy to review, easy to revert, and the history explains itself. Big commits hide bugs and can't be rolled back partially. |
| BP3 | **Layered backend (controller → service → repository)** | Each layer has one job, so business rules live in one place and are testable without HTTP or a database. Mixing them means rules get copied and drift apart. |
| BP4 | **DTOs separate from entities** | The API shape and the table shape can change independently, and internal fields (like `password_hash`) can't leak by accident. Returning entities directly has leaked passwords in real systems. |
| BP5 | **Validate at the edge (`@Valid`, Zod)** | Bad input is rejected before it reaches business logic, with a clear error. Without it, bad data reaches the database or causes 500 errors. |
| BP6 | **Exact money types** | Floats can't represent 0.10 exactly; errors add up and ledgers stop balancing. |
| BP7 | **Database migrations (Flyway)** | Every environment gets the same schema from versioned, reviewable scripts. Hand-edited schemas drift and break deployments. |
| BP8 | **Constraints in the database (`UNIQUE`, `CHECK`, `NOT NULL`, foreign keys)** | The last line of defence if application code has a bug. A `CHECK (balance >= 0)` stops a negative balance even if a service forgot to. |
| BP9 | **Consistent error format (Problem Details + `code`)** | The app can show the right message by `code`, and support can find the request by `correlationId`. Ad-hoc errors force string matching on messages. |
| BP10 | **Correlation IDs in logs** | One ID traces a request across app, proxy and backend logs. Without it, debugging production means guessing by timestamp. |
| BP11 | **Secrets outside the repo** | Public repos are scanned by bots within minutes; leaked keys get abused. |
| BP12 | **Least privilege** | Each endpoint allows only the role that needs it; actuator endpoints are restricted. Limits damage when something is misconfigured. |
| BP13 | **Hash passwords and PINs with BCrypt** | Slow, salted hashes make stolen databases expensive to crack. Plain or fast hashes (MD5, SHA-1) are cracked in hours. |
| BP14 | **Don't reveal whether an account exists** | Generic login errors and 404 for other customers' accounts stop attackers listing valid users or account IDs. |
| BP15 | **Server state vs client state (TanStack Query vs Zustand)** | Server data needs caching, refetching and invalidation; app state doesn't. Putting both in one store leads to stale balances and manual cache code. |
| BP16 | **Typed API client generated from OpenAPI** | The app fails to compile if the backend contract changes, instead of failing at runtime in front of a customer. |
| BP17 | **Strict TypeScript and lint in CI** | Catches whole classes of bugs (undefined values, wrong types) before review. |
| BP18 | **Accessible UI (labels, roles, font scaling)** | Required for real banking apps and screen-reader users; also makes UI tests more reliable because they find elements by label. |
| BP19 | **Idempotency for money-moving requests** | Networks retry. Without an idempotency key, a retry after a timeout can charge the customer twice. |
| BP20 | **Lock rows in a fixed order** | Two transfers in opposite directions can deadlock if they lock accounts in different orders. A fixed order (ascending ID) makes that impossible. |
| BP21 | **Keep secrets in hardware, not storage** | Keys in the Secure Enclave / Keystore can't be copied off the phone; tokens in plain storage can. |
| BP22 | **12-factor config (environment variables, profiles)** | The same build runs in dev, test and prod with different config, so what you tested is what you ship. |
| BP23 | **Health checks (Actuator)** | Docker and Kubernetes restart or stop routing to unhealthy instances automatically. |
| BP24 | **Contract-first API design** | Request and response are agreed (in `docs/api/README.md`) before code, so app and backend can be built in parallel and match. |

Practices specific to later milestones (pinning, token rotation, outbox, probes) are added to this table when their plans are written.

---

## 5. The explain-before-commit routine

Before every commit, Claude posts this in chat and also appends it to `docs/learning/m<n>-<name>.md`:

```markdown
### <commit message>

**What we're doing:** one or two sentences.

**Code walkthrough:** the key lines, with the syntax explained
(e.g. what `useEffect(() => {...}, [deps])` does, what `@Transactional` means).

**Best practice:** BP<n> <name>, and why it's best practice here.

**API (if this commit adds or changes an endpoint):** the request and response
example from docs/api/README.md.

**Interview question you could get:** one question + a two-sentence answer.
```

Then: run the tests, show the result, commit. At the end of each milestone: stop for questions before starting the next.

---

## 6. Milestones at a glance

Each milestone is one branch and one pull request.

### M0 Foundations: [plan](2026-12-09-m0-foundations.md)
Repo, Java 21, backend skeleton with health check, Docker Compose MySQL, Expo app skeleton, Next.js skeleton, CI workflows, docs skeleton.

### M1 Core banking: [plan](2026-12-09-m1-core-banking.md)
Correlation IDs, Problem Details errors, schema (customers, accounts, transactions, ledger, OTP, audit), registration + OTP, password login with JWT, lockout, accounts, transaction history with cursor pagination, OpenAPI → TypeScript types, mobile design system, money formatting, API client, auth screens, home dashboard, history with FlashList, dev seed data.

### M2 Banking security: tasks to be detailed
1. Flyway: `devices`, `refresh_tokens`, `login_challenges`; PIN columns on `customers`.
2. `pocket-security` Expo module: `createDeviceKey`, `sign`, `hasKeys`, `deleteKeys` (Swift + Kotlin), with the Simulator software fallback.
3. Device binding: login returns `DEVICE_BINDING_REQUIRED`, OTP, `POST /auth/device/bind` with PIN, one active device, 12-hour cooling-off.
4. Quick login: `POST /auth/challenge`, `POST /auth/login/quick` (signature + PIN), PIN lockout, `POST /auth/pin/reset` + confirm.
5. Refresh tokens: rotation, reuse detection, single-flight refresh in the app, `POST /auth/logout`.
6. App lock: idle timer (5 min), background lock, privacy overlay, `expo-screen-capture`.
7. Optional biometrics: `createBiometricKey`, `signWithBiometrics`, `PUT/DELETE /me/device/biometric-key`, fallback to PIN on `BIOMETRIC_KEY_INVALIDATED`.
8. HTTPS: Caddy + mkcert, Simulator root CA, Android debug trust, certificate pinning by SPKI with a backup pin.
9. Integrity signals (demo, clearly labelled).
10. Verify on iPhone 11 Pro (Secure Enclave, PIN path) and Oppo (Keystore, fingerprint). Threat model doc.

### M3 Transfers: tasks to be detailed
1. Flyway: `idempotency_records`, `transfer_previews`.
2. `POST /transfers/preview` by account number or mobile number, masked name, limits.
3. Canonical signing text and server verification.
4. `POST /transfers` with idempotency, row locking in ID order, limits, cooling-off cap, ledger entries, audit.
5. `GET /transfers/{id}` and `GET /transfers?idempotencyKey=`.
6. Concurrency test (20 parallel transfers) and replay tests.
7. App: enter → review → approve (PIN or biometrics) → receipt; timeout handling; double-tap protection.

### M4 Testing like a bank: tasks to be detailed
Maestro flows, SIT test cases, UAT scripts, regression checklist, defect log with severities, JMeter plan + results, MobSF + ZAP scans, VAPT-style report with fixes.

### M5 Delivery: tasks to be detailed
Admin portal (login, customers, transactions, freeze/unfreeze, device revoke, audit log, OTP outbox), Docker images, kind cluster with Kustomize (MySQL StatefulSet, backend 2 replicas with probes, admin, Ingress), CodeQL, Dependabot, release checklist, BAU runbook, final README and decisions doc.

### M6 (optional, future) Other banks
Spec section 9.7.

---

## 7. Definition of done (every milestone)

- [ ] All tasks in the milestone plan are checked off.
- [ ] `./mvnw verify`, `npm test`, `npm run lint`, `npm run typecheck` pass locally and in CI.
- [ ] The app runs in the iOS Simulator against the local backend and the milestone's demo works end to end.
- [ ] `docs/api/README.md` matches the endpoints that now exist.
- [ ] `docs/DECISIONS.md` has an entry for every new decision.
- [ ] `docs/learning/m<n>-*.md` has an entry for every commit.
- [ ] README updated (status table, screenshots if UI changed).
- [ ] Pull request opened, CI green, merged to `main`.
