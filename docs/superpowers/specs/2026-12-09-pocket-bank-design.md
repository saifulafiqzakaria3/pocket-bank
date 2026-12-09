# Pocket Bank: Design

| | |
|---|---|
| Status | Approved by owner, 9 December 2026 |
| Date | 9 December 2026 |
| Owner | Saiful (reviews and explains); Claude (writes the code) |
| Repo | `pocket-bank` (monorepo: mobile, backend, admin, infra, docs) |

> **How to read this document.** Each section starts with what it is in plain words, then the detail. Terms in **bold** the first time are explained in the [Glossary](#17-glossary) at the end. Anything marked *(builder's call)* is a decision made while designing that you can still change.

---

## 1. What we are building, and why

**Pocket Bank** is a small but realistic digital bank: a customer mobile app, the backend that holds accounts and moves money, and an admin web portal for bank staff.

It is a portfolio and learning project. The goal is to get hands-on with the work described in a **Senior Mobile Application Developer** job description at a Malaysian bank, and to have real stories and real code to talk about in the interview.

Every feature is chosen because it maps to a line in that job description. The money is fake, but the engineering is done the way a bank would expect: secure login, a transfer that can never charge twice, tests at every level, a CI pipeline, and the documents a bank needs before handing a system over to its support team.

### Who it is for

| Reader | What they should get from it |
|---|---|
| **Saiful** (owner) | Hands-on understanding of every part, written up so it can be revised before the interview |
| **Interviewers / GitHub visitors** | A clear README, an architecture they can follow in two minutes, and proof of banking-grade decisions |

### How we work *(agreed)*

- Claude writes the code. Saiful does not have time to write it.
- Work is committed **piece by piece**. Before each step Claude says what we are about to do and how.
- Before each commit Claude explains the code, including the syntax (for example React hooks such as `useEffect`, or Spring annotations such as `@Transactional`), so Saiful can answer interview questions about it.
- *(agreed)* All code follows established best practices, and every explanation names the practice and says **why** it is best practice (what goes wrong without it).
- *(agreed)* Every API endpoint is documented with an example **request and response**: method, path, headers and JSON body, plus at least one error response. These live in `docs/api/` and in the commit explanation.
- *(builder's call)* Each explanation is also saved into `docs/learning/` so it can be re-read later as revision notes.
- *(builder's call)* Claude explains in chat, then commits and carries on; it does not wait for a reply on every commit. Each milestone ends with a pause for questions before the next one starts. Saiful can switch to "wait for my OK on every commit" at any time.
- *(builder's call)* Work happens on one branch per milestone (`m1-core-banking`, …) and lands on `main` through a pull request, so CI runs and the history shows a normal review workflow. Creating the GitHub repo and the first push happen only after Saiful says go.

---

## 2. Goals, non-goals, anti-goals

### Goals

1. A React Native app (iOS first, Android verified) a customer can use to register, bind their phone, log in with a 6-digit app PIN (biometrics optional), view accounts and history, and transfer money to other Pocket Bank customers.
2. A Spring Boot backend with a MySQL database that stores money exactly and never double-debits.
3. Banking security done properly: device binding, device keys in secure hardware, app PIN with optional biometrics, transaction signing, certificate pinning, secure storage, session timeouts, app-switcher privacy.
4. A Next.js admin portal: search customers, view transactions, freeze accounts, read the audit log.
5. Testing that mirrors a bank's phases: unit, integration, end-to-end, SIT/UAT test documents, JMeter load test, a VAPT-style security report.
6. CI/CD on GitHub Actions, Docker, and a Kubernetes deployment on a local cluster.
7. Documents: README, decisions doc (why this way, limitations, future improvements), BAU runbook.

### Non-goals (we are deliberately not doing these)

- Real money, or real PayNet/DuitNow connections.
- Sending money to other banks. Transfers go only between Pocket Bank accounts, found by account number or registered mobile number. [Section 9.7](#97-future-sending-to-other-banks) explains how to add other banks later.
- Real eKYC (identity card scan, liveness check).
- Publishing to the App Store or Play Store.
- Deploying to a public cloud.
- Cards, loans, multi-currency, push notifications, chat support.

### Anti-goals (these would make the project a failure even if it works)

- **Code Saiful cannot explain.** Every commit must be small enough to walk through.
- **Security theatre presented as real.** Every protection that is only a demo (for example simple jailbreak checks) is labelled as such, with what a real bank would use instead.
- **Floating-point money.** Never `float`/`double`/JS `number` arithmetic for amounts.
- **Secrets in the public repo.** No keys, passwords or certificates committed.
- **Giant silent commits.**

---

## 3. Constraints

| Constraint | Effect on the design |
|---|---|
| Built on Saiful's Mac (Apple Silicon) | iOS Simulator is the main test device; Android emulator is available for Android checks. |
| Test phones: iPhone 11 Pro (**Face ID currently broken**) and an Oppo phone on Android 12 | Biometrics must be optional; the app PIN is the default second factor. Hardware keys are verified on both phones. Biometric login is tested on the Oppo and with the Simulator's simulated Face ID. |
| Java 17 installed, project needs Java 21 | First step installs Java 21 (Temurin) alongside 17. |
| Maven not installed | The backend ships with the **Maven Wrapper** (`./mvnw`), which downloads Maven itself. |
| Docker 29 installed and running | MySQL, local TLS proxy, JMeter, MobSF and the k8s cluster all run in Docker. |
| `kind` not installed | Installed in Milestone 5 only. |
| Free tools only | GitHub Actions free tier, open-source scanners, no paid RASP or app-shielding SDK. |
| Public GitHub repo | No secrets committed; local secrets live in git-ignored `.env` files. |
| Interview date not fixed | Milestones are ordered so the most interview-relevant work (core app + security) is finished first. |

---

## 4. Approaches considered

### 4.1 Overall shape *(chosen: A)*

| | Approach | Trade-off | Decision |
|---|---|---|---|
| **A** | **Expo (development build) + Spring Boot + Next.js, one monorepo** | Current React Native recommendation, fast setup, native modules still possible. Expo generates the `ios/` and `android/` folders, so less hand-editing of Podfile/Gradle. | **Chosen** |
| B | Bare React Native CLI instead of Expo | More time inside `ios/` and `android/`, closer to many bank codebases, but about 30% slower and harder upgrades. | Rejected: time |
| C | Angular for the admin portal | Covers "Angular 2+" in the JD, but adds a second frontend framework to explain. | Rejected: focus |
| — | Node.js backend | Faster to build, but misses the Java/J2EE line in the JD. | Rejected: JD fit |
| — | Separate repos per part | Realistic for banks, but scatters the portfolio. | Rejected: discoverability |

### 4.2 Backend framework *(chosen: Spring Boot 4)*

Spring Boot is the most common Java backend in banks and has the ecosystem we need (Spring Security, Spring Data JPA, Actuator). Alternatives considered: **Quarkus** and **Micronaut** (faster startup, lower memory, smaller ecosystems), **Jakarta EE on an application server** (what older bank systems run; heavy), **NestJS** (not Java). Spring Boot **4** rather than 3, because 4 is the current line and new projects should start on a supported version. Full reasoning goes into the decisions doc.

### 4.3 Java version *(chosen: Java 21 LTS)*

Java 21 is the long-term-support version banks are moving to now, and it has everything we use (records, virtual threads, pattern matching). Java 25 is newer but adds little here. Moving later is a small change.

### 4.4 Database *(chosen: MySQL 8.4 LTS)*

MySQL is named in the JD. PostgreSQL was the first pick for its strictness, but everything this project needs works in MySQL 8.4: `DECIMAL(19,2)`, check constraints, window functions, row locking, Testcontainers. JPA and Flyway keep the code mostly database-neutral.

### 4.5 Build tool *(builder's call: Maven)*

Maven over Gradle, because Maven is far more common in bank Java teams and its `pom.xml` is easier for a beginner to read.

---

## 5. Architecture

### 5.1 The big picture

In plain words: the **mobile app** talks to the **backend** over HTTPS. The backend is the only thing that touches the **database**. Bank staff use the **admin portal**, which also talks to the backend. The app never talks to the database directly, and the admin portal never touches customer devices.

```mermaid
flowchart LR
  subgraph Phone["Customer's phone"]
    APP["Pocket Bank app<br/>React Native + Expo"]
    SEC["pocket-security module<br/>Swift + Kotlin<br/>(Secure Enclave / Keystore keys)"]
    APP --- SEC
  end

  subgraph Server["Backend (Docker / Kubernetes)"]
    PROXY["TLS proxy<br/>Caddy"]
    API["Spring Boot API<br/>/api/v1 (customers)<br/>/admin/v1 (staff)"]
    DB[("MySQL 8.4")]
    PROXY --> API --> DB
  end

  subgraph Staff["Bank staff browser"]
    ADMIN["Admin portal<br/>Next.js"]
  end

  APP -- "HTTPS + certificate pinning" --> PROXY
  ADMIN -- "HTTPS (server-side calls)" --> API
```

### 5.2 Why it is split this way

| Part | Why it exists | What it must never do |
|---|---|---|
| Mobile app | Customer experience; holds the device key | Decide anything about money. Every rule is re-checked on the server. |
| Native security module | The only place the private key lives; it can't be read by JavaScript | Export the private key |
| TLS proxy | Terminates HTTPS so we can demo certificate pinning locally | Contain business logic |
| Backend API | Single source of truth for customers, accounts, money, audit | Trust anything the app says without checking |
| MySQL | Durable, transactional storage | Be reachable from the internet |
| Admin portal | Staff tools, separate login and roles | Share customer login or tokens |

### 5.3 One request, end to end (a transfer)

1. Customer enters recipient account and amount. The app calls `POST /transfers/preview`. The backend checks the recipient exists and returns their masked name ("AH\*\*\* B\*\*\*").
2. Customer taps **Approve** and enters their app PIN (or uses Face ID / fingerprint if they turned biometrics on). The app asks the native module to **sign** the transfer details with the phone's private key.
3. The app sends `POST /transfers` with the signature and an **idempotency key** (a random ID for this attempt).
4. The backend verifies the signature with the device's public key (and the PIN, if one was used), locks both accounts, checks balance and limits, moves the money, writes ledger entries and an audit record, all in one database **transaction**.
5. The backend returns the receipt. If the network dropped and the app retries with the same idempotency key, the backend returns the same receipt instead of moving money again.

---

## 6. Tech stack

| Layer | Technology | What it is, in plain words | Why this one |
|---|---|---|---|
| Mobile framework | **React Native** (New Architecture, Hermes) via **Expo SDK** (latest at setup, 58 at time of writing) with a **development build** | Write the app once in TypeScript, run it as a real native app on iOS and Android | Covers React Native, TypeScript, iOS and Android in the JD |
| Navigation | **Expo Router** | Screens are files in `src/app/`; the folder structure is the navigation | Standard with Expo; easy to read |
| Server data | **TanStack Query** | Fetches, caches and refreshes data from the API | Separates server data from app state; handles retries and loading states |
| App state | **Zustand** | A tiny store for things like "is the session locked" | Simpler than Redux for this size; easy to explain |
| Forms | **React Hook Form + Zod** | Form handling plus validation rules written once | Type-safe validation, used for amounts and logins |
| Lists | **FlashList** | A fast list that recycles rows | Transaction history at scale |
| Secure storage | **expo-secure-store** | Saves small secrets in iOS Keychain / Android Keystore | Refresh token storage |
| Device keys & signing | **Our own Expo module `pocket-security`** (Swift + Kotlin) | Native code that creates keys in secure hardware and signs data, optionally behind biometrics | Shows native module skills; the core of device binding and quick login |
| Screen privacy | **expo-screen-capture** + privacy overlay | Blocks screenshots on Android, hides balances in the app switcher | MASVS platform requirement |
| API types | **springdoc-openapi** → **openapi-typescript** + **openapi-fetch** | Backend describes its API; TypeScript types are generated from it | App and admin can't drift from the API contract |
| Backend | **Spring Boot 4**, **Java 21**, **Maven** (wrapper) | The server application framework | Bank standard; covers Java in the JD |
| Security | **Spring Security** + OAuth2 Resource Server (JWT) | Checks every request's token and role | Standard, well documented |
| Data access | **Spring Data JPA** (Hibernate) | Java objects mapped to database tables | Standard; less SQL boilerplate |
| Migrations | **Flyway** | Versioned SQL scripts that build the database schema | Repeatable schema, reviewable SQL |
| Database | **MySQL 8.4 LTS** | Relational database | Named in the JD |
| Observability | **Spring Boot Actuator**, Micrometer, JSON logs with correlation IDs | Health checks, metrics, traceable logs | Needed for Kubernetes probes and debugging |
| Admin portal | **Next.js** (App Router, latest stable) + TypeScript | React web framework that also runs code on the server | Shares React/TS knowledge; covers Next.js in the JD |
| Local runtime | **Docker Compose**, **Caddy** (TLS proxy), **mkcert** (local certificates) | Runs MySQL, backend, admin and HTTPS locally with one command | Realistic HTTPS for pinning |
| Orchestration | **Kubernetes** on **kind** with **Kustomize** | Runs the containers as a small cluster on the Mac | Covers Kubernetes in the JD |
| CI/CD | **GitHub Actions**, Dependabot, CodeQL | Builds and tests every push; scans dependencies and code | Covers CI/CD and DevOps |
| Testing | JUnit 5, Mockito, **Testcontainers**, Jest, React Native Testing Library, **Maestro**, **JMeter**, **MobSF**, **OWASP ZAP** | See [section 12](#12-testing-strategy) | Mirrors a bank's test phases |

Exact versions are pinned when each part is created and listed in each part's README *(builder's call)*.

---

## 7. Repository layout

```
pocket-bank/
├── README.md                  # project front page for GitHub
├── docs/
│   ├── DECISIONS.md           # why this way, limitations, future improvements
│   ├── architecture.md        # diagrams and flows (grows each milestone)
│   ├── learning/              # commit-by-commit explanations, for revision
│   ├── security/              # threat model, VAPT-style report
│   ├── testing/               # SIT, UAT, regression documents, defect log
│   ├── operations/            # BAU runbook, release checklist
│   └── superpowers/           # this spec and the implementation plan
├── mobile/                    # Expo React Native app
│   ├── src/app/               # screens (Expo Router)
│   ├── src/features/          # auth, accounts, transfers, settings
│   ├── src/lib/               # api client, security helpers, money formatting
│   ├── src/ui/                # design system: tokens and shared components
│   ├── modules/pocket-security/  # our native module (Swift + Kotlin)
│   └── .maestro/              # end-to-end test flows
├── backend/                   # Spring Boot app (Maven)
│   └── src/main/java/com/pocketbank/
│       ├── auth/  customer/  device/  account/  transfer/
│       ├── admin/  audit/
│       └── common/            # errors, security config, web filters
├── admin/                     # Next.js admin portal
├── infra/
│   ├── docker-compose.yml
│   ├── caddy/                 # TLS proxy config
│   └── k8s/                   # Kustomize manifests
├── tests/
│   ├── performance/           # JMeter plans
│   └── security/              # ZAP / MobSF configs
└── .github/workflows/         # CI pipelines
```

The backend is organised **by feature** (`transfer/`, `account/`) rather than by layer (`controllers/`, `services/`). Each feature folder holds its own controller, service, repository and entities. This keeps related code together and is easier to navigate.

---

## 8. Mobile app design

### 8.1 Screens

```
Welcome ─┬─ Register ── Verify OTP ── Create PIN ──────────┐
         └─ Log in (password) ─┬─ (new phone) OTP, PIN ───┤
                               └─ (bound phone) ──────────┤
Quick log in (PIN, or biometrics if on) ──────────────────┤
                                                          ▼
                                                     Home dashboard
                                   ┌──────────────────┼───────────────┐
                             Account detail       Transfer         Settings
                          (transaction history)  enter → review   PIN, biometrics, log out
                                                 → approve → receipt
Lock screen (after 5 min idle or app returns from background)
```

### 8.2 How the app code is organised

| Folder | Holds | Example |
|---|---|---|
| `src/app/(auth)/` | Screens before login | `login.tsx`, `register.tsx`, `verify-otp.tsx` |
| `src/app/(app)/` | Screens after login, protected by a session guard | `index.tsx` (home), `transfer/review.tsx` |
| `src/features/<name>/` | Hooks, API calls and components for one feature | `useTransactions()`, `TransferForm` |
| `src/lib/api/` | One HTTP client: adds the access token and correlation ID, refreshes the token once when it expires, maps errors | `apiClient.ts` |
| `src/lib/security/` | Session store, idle timer, privacy overlay, calls to the native module | `useIdleLock()` |
| `src/lib/money/` | Parsing and formatting amounts as strings, never floats | `formatMYR("1250.75")` → `RM 1,250.75` |
| `src/ui/` | Design tokens (colours, spacing, type) and shared components | `Button`, `AmountText`, `Screen` |

### 8.3 State: where each kind of data lives

| Data | Where | Why |
|---|---|---|
| Accounts, transactions, profile | TanStack Query cache, memory only | Comes from the server; refetched, never written to disk |
| Access token | Memory (Zustand) | Short-lived; gone when the app is killed |
| Refresh token | Memory (Zustand) | Keeps an active session alive; **never written to disk** (see 9.4) |
| Device private key(s) | Secure Enclave / Android Keystore, via our module | Never leave the hardware; the only long-lived credentials on the phone |
| App PIN | Nowhere | Typed each time, sent over pinned HTTPS, checked by the server |
| Device ID | expo-secure-store | Identifies this installation to the backend |
| UI preferences (hide balance) | Plain storage | Not sensitive |

On logout, lock or session expiry the app clears the query cache and the access token.

### 8.4 The native module: `pocket-security`

Written with the **Expo Modules API** in Swift (iOS) and Kotlin (Android). It exposes these functions to JavaScript:

| Function | iOS | Android |
|---|---|---|
| `createDeviceKey()` → public key | P-256 key in the **Secure Enclave**, usable only while the phone is unlocked (`WhenUnlockedThisDeviceOnly`); no prompt | EC P-256 key in **Android Keystore**, StrongBox if the phone has it; no prompt |
| `sign(payload)` → signature | Signs with the device key | Signs with the device key |
| `createBiometricKey()` → public key *(optional feature)* | Second Secure Enclave key with `biometryCurrentSet` (dies if enrolled faces change) | Second Keystore key with `setUserAuthenticationRequired(true)` and `setInvalidatedByBiometricEnrollment(true)` |
| `signWithBiometrics(payload, prompt)` → signature | Face ID / Touch ID prompt, then signs | `BiometricPrompt` with a `CryptoObject`, then signs |
| `hasKeys()` / `deleteKeys()` | Keychain query / delete | Keystore query / delete |
| `getIntegritySignals()` | Basic jailbreak checks (demo only) | Basic root checks (demo only) |

The private key is created inside the secure hardware and cannot be exported, so even malware that reads the app's memory can't copy it.

**Simulator fallback *(builder's call)*.** The iOS Simulator may not offer a Secure Enclave. The module checks `SecureEnclave.isAvailable` at runtime. If it is false, it creates software P-256 keys stored in the Keychain with the same access rules, and reports `keyStorage: "software-fallback"` to the backend, which records it on the device row. This is labelled clearly in the UI (debug builds only) and in the docs. The real Secure Enclave path is verified on a physical iPhone at the end of Milestone 2. The Android emulator has a working Keystore (no StrongBox), so Android needs no fallback.

**Two factors for every session and transfer *(agreed: biometrics optional)*.** The device key proves *which phone* is asking (something you have). A second factor proves *who* is holding it:

- **Default: a 6-digit app PIN** (something you know). It is sent with the signed request and checked by the server against a BCrypt hash. Five wrong tries lock the PIN; the customer resets it with password + OTP.
- **Optional: biometrics** (something you are). Turned on in Settings, it creates the second, biometric-protected key. Signing with that key replaces typing the PIN.
- If the OS destroys the biometric key (enrolled faces or fingerprints changed), the server rejects it with `BIOMETRIC_KEY_INVALIDATED`, the app turns biometrics off and falls back to the PIN. No re-binding is needed, because the device key is untouched.
- A phone with no working biometrics, like the test iPhone 11 Pro, works fully with the PIN.

Why an app PIN and not the phone's own passcode: the server can't confirm the passcode was checked, and family members often know it. A server-checked app PIN plus a device key is the norm in Malaysian bank apps.

### 8.5 UI and accessibility *(builder's call)*

- Clean, calm banking style; amounts in a tabular font; RM formatting via `Intl.NumberFormat('ms-MY', { currency: 'MYR' })`.
- Edge states designed: loading, empty, error, offline, long names, large amounts.
- Accessibility labels on every control; supports Dynamic Type / font scaling; dark mode.
- English only for now (Bahasa Malaysia listed as future work).

---

## 9. Backend design

### 9.1 Layers inside each feature

```
HTTP request
   │
   ▼
Controller   @RestController   – reads JSON, validates input, calls the service
   │
   ▼
Service      @Service          – business rules; @Transactional boundaries live here
   │
   ▼
Repository   Spring Data JPA   – reads/writes tables
   │
   ▼
MySQL
```

Request and response bodies are Java **records** (small immutable data classes). Entities are separate from DTOs so the API shape can change without changing the database.

### 9.2 Data model

```mermaid
erDiagram
  CUSTOMERS ||--o{ DEVICES : binds
  CUSTOMERS ||--o{ ACCOUNTS : owns
  CUSTOMERS ||--o{ REFRESH_TOKENS : has
  ACCOUNTS ||--o{ LEDGER_ENTRIES : records
  TRANSACTIONS ||--|{ LEDGER_ENTRIES : "has 2"
  CUSTOMERS ||--o{ IDEMPOTENCY_RECORDS : sends
  CUSTOMERS ||--o{ OTP_CHALLENGES : receives
```

| Table | Key columns | Notes |
|---|---|---|
| `customers` | id, full_name, email (unique), mobile (unique), password_hash, pin_hash, status (`ACTIVE`/`LOCKED`/`FROZEN`), failed_login_count, locked_until, failed_pin_count, pin_locked_until | Password and PIN hashed with BCrypt. Mobile number doubles as the transfer lookup ID |
| `devices` | id, customer_id, device_id, platform, model, public_key, biometric_public_key (nullable), key_storage (`HARDWARE`/`SOFTWARE_FALLBACK`), status (`ACTIVE`/`REVOKED`), bound_at, cooling_off_until | **One active device per customer** |
| `accounts` | id, customer_id, account_number (unique, 12 digits), type, currency (`MYR`), balance `DECIMAL(19,2)`, status | `CHECK (balance >= 0)` |
| `transactions` | id (UUID), reference, from_account_id, to_account_id, amount `DECIMAL(19,2)`, note, status, created_at | One row per transfer |
| `ledger_entries` | id, transaction_id, account_id, direction (`DEBIT`/`CREDIT`), amount, balance_after | **Double-entry**: each transfer writes one debit and one credit |
| `idempotency_records` | (customer_id, idem_key) primary key, request_hash, status, response_code, response_body (JSON), created_at | Makes retries safe |
| `refresh_tokens` | id, customer_id, device_id, token_hash, family_id, expires_at, revoked_at, replaced_by | Stored hashed; rotated on use |
| `otp_challenges` | id, customer_id, purpose, code_hash, expires_at, attempts, used_at | 6 digits, 5 minutes, 3 attempts |
| `login_challenges` | id, device_id, nonce, expires_at, used_at | For quick login; single use, 60 seconds |
| `audit_logs` | id, actor_type, actor_id, action, target, details (JSON), ip, correlation_id, created_at | Append-only |
| `admin_users` | id, username, password_hash, role | Separate from customers |

Schema changes only through Flyway migration files (`V1__create_customers.sql`, …). New customers get one savings account with **RM 10,000.00** of demo money *(builder's call)*.

### 9.3 API

All customer endpoints are under `/api/v1`, staff endpoints under `/admin/v1`. The OpenAPI description is served at `/v3/api-docs` and browsable in Swagger UI in the `dev` profile only.

| Method & path | What it does |
|---|---|
| `POST /auth/register` | Create customer + savings account; sends an OTP |
| `POST /auth/login` | Password login. Returns tokens on the bound device, or `DEVICE_BINDING_REQUIRED` + OTP challenge on a new one |
| `POST /auth/otp/verify` | Check the OTP for registration or device binding |
| `POST /auth/device/bind` | Register this phone's device key and set the app PIN; revokes any previous device; starts cooling-off |
| `POST /auth/challenge` | Get a one-time nonce for quick login |
| `POST /auth/login/quick` | Nonce signed by the device key + PIN, or signed by the biometric key; returns tokens |
| `POST /auth/pin/reset` | Reset a forgotten or locked PIN with password + OTP |
| `PUT /me/device/biometric-key` | Turn biometrics on: register the biometric public key |
| `DELETE /me/device/biometric-key` | Turn biometrics off |
| `POST /auth/refresh` | Swap a refresh token for new tokens (rotation) |
| `POST /auth/logout` | Revoke this device's refresh tokens |
| `GET /me` | Profile and device info |
| `GET /accounts` | The customer's accounts and balances |
| `GET /accounts/{id}/transactions?cursor=&limit=` | History, newest first, **cursor pagination** |
| `POST /transfers/preview` | Validate a transfer to a Pocket Bank account (by account number or registered mobile number) and return the recipient's masked name |
| `POST /transfers` | Execute a signed transfer. Requires `Idempotency-Key` header |
| `GET /transfers/{id}` | Transfer status by ID |
| `GET /transfers?idempotencyKey=` | Transfer status by the key the app generated, used after a timeout when the app never received the ID |

Admin: `POST /admin/v1/auth/login`, `GET /customers?query=`, `GET /customers/{id}`, `POST /accounts/{id}/freeze` and `/unfreeze`, `POST /devices/{id}/revoke`, `GET /transactions?…`, `GET /audit-logs?…`, and `GET /dev/otp-outbox` (dev profile only).

**Errors** use the standard **Problem Details** format (RFC 9457) plus our own `code` field, so the app can show the right message:

```json
{
  "type": "https://pocketbank.dev/errors/insufficient-funds",
  "title": "Insufficient funds",
  "status": 422,
  "code": "INSUFFICIENT_FUNDS",
  "correlationId": "7f3c…"
}
```

Codes include `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`, `DEVICE_BINDING_REQUIRED`, `INVALID_SIGNATURE`, `INVALID_PIN`, `PIN_LOCKED`, `BIOMETRIC_KEY_INVALIDATED`, `INSUFFICIENT_FUNDS`, `DAILY_LIMIT_EXCEEDED`, `COOLING_OFF_LIMIT`, `ACCOUNT_FROZEN`, `IDEMPOTENCY_KEY_REUSED`, `VALIDATION_FAILED`.

Every request gets an `X-Correlation-Id` (created by the app, or by the backend if missing). It is logged with every line and returned in every error, so one request can be traced end to end.

### 9.4 Login, device binding and sessions

```mermaid
sequenceDiagram
  participant A as App
  participant M as pocket-security
  participant B as Backend
  Note over A,B: First login on a new phone
  A->>B: POST /auth/login (email, password)
  B-->>A: DEVICE_BINDING_REQUIRED + otpChallengeId (OTP to outbox)
  A->>B: POST /auth/otp/verify (code)
  A->>M: createDeviceKey() (no prompt)
  M-->>A: publicKey
  Note over A: Customer creates a 6-digit PIN
  A->>B: POST /auth/device/bind (deviceId, publicKey, pin)
  B-->>A: tokens; cooling-off for 12h
  Note over A,B: Later: quick login with PIN (default)
  A->>B: POST /auth/challenge (deviceId)
  B-->>A: nonce
  Note over A: Customer types PIN
  A->>M: sign(nonce)
  M-->>A: signature
  A->>B: POST /auth/login/quick (signature, pin)
  B-->>A: tokens
  Note over A,B: Or, if biometrics are turned on
  A->>M: signWithBiometrics(nonce) (Face ID / fingerprint)
  M-->>A: biometricSignature
  A->>B: POST /auth/login/quick (biometricSignature)
  B-->>A: tokens
```

| Rule | Value *(builder's call; configurable)* | Inspired by |
|---|---|---|
| One active device per customer | binding a new phone revokes the old one | BNM anti-scam measures (2022) |
| Cooling-off after binding | 12 hours; transfers capped at RM 1,000 total during it | BNM anti-scam measures |
| OTP | 6 digits, 5 min, 3 attempts; delivered to a **mock outbox** (logged and visible in admin, dev only) | Replaces SMS, which we can't send |
| Password lockout | 5 failures → locked 15 minutes | Common bank practice |
| Access token | JWT signed with ES256, 10 minutes | Short-lived limits damage if stolen |
| Refresh token | Random 256-bit, stored hashed on the server, held **in app memory only**, bound to device, **rotated on every use**; reuse of an old one revokes the whole family | OAuth security best practice |
| App idle lock | 5 minutes without interaction, or on return from background → session ends, lock screen | Bank app norm |
| Absolute session | 12 hours, then full login | Limits long-lived sessions |
| App PIN | 6 digits; trivial PINs rejected (`111111`, `123456`, …); BCrypt hash; 5 wrong → PIN locked; reset with password + OTP | Malaysian bank app norm |
| Biometrics | Optional, turned on in Settings. Adds a second key that needs Face ID / fingerprint. If the OS invalidates it, the app falls back to the PIN with no re-binding | Usability; works with broken Face ID |
| Password fallback | Password login still works on the bound device; transfers still need the device key + PIN or biometrics | Usability |

**How the session fits together *(builder's call)*.** There is exactly one way to start a session on a bound phone: a **server challenge-response** signed by the device key plus the app PIN (or signed by the biometric key, if turned on), or password login as the fallback.

1. **Cold start, unlock after idle, return from background:** always a new server challenge-response. The lock screen is not a local-only check; unlocking proves the device key and the PIN (or biometrics) to the server and gets fresh tokens.
2. **During an active session:** the access token expires every 10 minutes and the app silently swaps the in-memory refresh token for a new pair. No prompt.
3. **Lock, logout, idle, background, or app killed:** both tokens are dropped from memory; the app tells the server to revoke the refresh token where it can.

Why: the only long-lived secrets on the phone are hardware-bound keys, so nothing usable can be copied off the disk. Every session start is checked by the server, which is the story to tell in the interview. Cost: a PIN or biometric prompt on every reopen, which matches how Malaysian bank apps behave.

### 9.5 Transfers: how money moves safely

Inside one `@Transactional` service method:

1. **Idempotency.** Look up `(customer, Idempotency-Key)`.
   - Same key, same request: return the stored response. No money moves.
   - Same key, different request: reject with `IDEMPOTENCY_KEY_REUSED`.
   - New key: insert an `IN_PROGRESS` record. The primary key blocks two simultaneous requests with the same key.
2. **Signature.** Rebuild the canonical text `POCKETBANK-TRANSFER-V1|previewId|fromAccountId|amount|idempotencyKey|signedAt` and verify it. The recipient is fixed by the server-side preview (5-minute lifetime), so the app never needs the recipient's full account number when paying by mobile number. Verify it with the bound device's public key plus the PIN, or with the biometric key instead. Reject if `signedAt` is older than 2 minutes.
3. **Lock.** Load both accounts with `SELECT … FOR UPDATE`, always in ascending ID order so two opposite transfers can't **deadlock**.
4. **Rules.** Sender owns the account; accounts differ; both `ACTIVE`; amount > 0 with at most 2 decimals; balance covers it; daily limit RM 5,000; cooling-off cap.
5. **Move.** Update both balances with `BigDecimal`, insert the transaction and its two ledger entries, write the audit log.
6. **Finish.** Save the response on the idempotency record and commit. If anything fails, everything rolls back.

The app disables the **Approve** button after one tap, and after a timeout it calls `GET /transfers?idempotencyKey=…` instead of retrying blindly.

### 9.6 Audit

Logins, failed logins, device binding and revocation, transfers, freezes and admin actions are written to `audit_logs`. The admin portal can read them but nothing can edit or delete them.

### 9.7 Future: sending to other banks

Not built now (agreed). This is what changes if it's added later, as a Milestone 6 of about 2–3 evenings.

**1. Look up the recipient at another bank.** Add a mock "payment network" service: a second small Spring Boot app with its own database. It holds a directory mapping DuitNow-style IDs (mobile number, IC number, business number) and other banks' account numbers to a name and bank code. The preview screen calls it for the name check. Being a separate service also gives a real microservices example to talk about.

**2. Keep the books balanced.** Money leaving Pocket Bank can't be credited to one of our customer accounts. Add an internal **settlement account**: debit the customer, credit settlement. The ledger still balances. In the real world, the network settles what banks owe each other, and our settlement account is reconciled against that every day.

**3. Change the schema (new Flyway migration).**
- `transactions.to_account_id` becomes nullable.
- New columns: `transfer_type` (`INTERNAL` / `INTERBANK`), `recipient_bank_code`, `recipient_account`, `recipient_name`, `network_reference`.
- Statuses start to matter: `PENDING` → `COMPLETED`, `FAILED` or `REVERSED`.

**4. Make it asynchronous.** The network answers later, by callback or by us polling it. Handle timeouts with a status inquiry. If the payment fails, post a **reversal** entry that credits the customer back. Never delete the original debit.

**5. Don't lose payments in a crash.** Use the **outbox pattern**: write a "to send" row in the same database transaction as the debit, and a background worker sends it to the network and retries with the same `network_reference`. This avoids the gap where money is debited but the network was never told.

**6. App changes.** Bank picker, recipient type (account, mobile, IC), a "Pending" receipt state, and polling or push notification for the final result.

**7. Rules and testing.** A separate interbank daily limit, fees if any, and fraud screening of recipients (mule account lists). SIT gains new cases: network timeout, duplicate callbacks, success arriving after a timeout, failure and reversal.

None of today's design blocks this: the double-entry ledger, idempotency keys and transfer status lookup are exactly what an interbank flow builds on.

---

## 10. Admin portal design

- **Next.js App Router**. Pages are React **Server Components** that call the backend on the server, so the admin token never reaches browser JavaScript.
- **Login**: staff username and password → backend admin JWT → stored in an `httpOnly`, `Secure`, `SameSite=Strict` cookie.
- **Pages**: customers (search, detail with accounts and devices), transactions (filter by date, amount, account), account actions (freeze / unfreeze, with a reason), device revoke, audit log viewer, OTP outbox (dev only).
- **Roles**: one `ADMIN` role for now. Maker-checker (two staff approve sensitive actions) is listed as future work.

---

## 11. Security model

Mapped to **OWASP MASVS** (the mobile app security standard), so it can be discussed category by category in the interview.

| MASVS area | What Pocket Bank does | Honest limitation |
|---|---|---|
| Storage | Refresh token in Keychain/Keystore; nothing sensitive on disk; cache cleared on lock/logout | — |
| Crypto | Platform crypto only (Secure Enclave, Keystore, JDK); no home-made crypto | — |
| Auth | Device binding, challenge-response with device key + app PIN (biometrics optional), transaction signing, token rotation, lockout, idle lock | OTP goes to a mock outbox, not SMS |
| Network | HTTPS only; **certificate pinning** by public key (SPKI) with a backup pin, via iOS `NSPinnedDomains` and Android Network Security Config | Local certificates from mkcert; production would pin a real CA-issued key |
| Platform | Screenshot blocking on Android, privacy overlay in app switcher, deep links validated, no secrets in logs or clipboard | iOS can't fully block screenshots; we detect and blur |
| Code | Release builds minified (R8 on Android); dependencies scanned in CI | No commercial obfuscation |
| Resilience | Basic jailbreak/root signals reported to the backend and logged | **Demo only.** Real banks use RASP/app shielding plus App Attest / Play Integrity, which need paid SDKs or store-signed builds |
| Privacy | Minimal personal data; masked names in transfers | No real PDPA process |

Backend side: Spring Security on every route, input validation on every DTO, BCrypt passwords, ES256 JWT keys loaded from environment (never committed), CORS locked to the admin origin, security headers, rate-limited login via lockout, and Actuator endpoints restricted.

A short **threat model** (what we protect, from whom, and how) is written in `docs/security/threat-model.md` in Milestone 2.

---

## 12. Testing strategy

| Bank phase | What it means | How Pocket Bank does it |
|---|---|---|
| Unit testing | Test one class or function alone | JUnit 5 + Mockito (backend), Jest + React Native Testing Library (mobile), Vitest or Jest (admin) |
| Integration | Test parts together with a real database | `@SpringBootTest` + **Testcontainers** MySQL; MockMvc API tests; a concurrency test firing 20 parallel transfers and checking balances |
| Contract | App and API agree | Generated TypeScript types: if the API changes, `tsc` fails in CI |
| End-to-end | A user journey through the real app | **Maestro** flows: register → bind → transfer → receipt |
| SIT | All systems together in a test environment | Full stack in Docker Compose; written test cases in `docs/testing/sit-test-cases.md` with expected results and evidence |
| Regression | Nothing old broke | All automated suites in CI, plus a short manual checklist |
| UAT | Business users accept it | UAT scripts written as a business user would follow them, with sign-off table |
| Performance | Works under load | **JMeter** plan: login + transfer at increasing users; report p95 latency, error rate, throughput |
| VAPT | Security assessment | **MobSF** scan of the Android build, **OWASP ZAP** scan of the API, CodeQL + Dependabot; findings and fixes written up in `docs/security/vapt-report.md` |

Defects found during these phases go into `docs/testing/defect-log.md` with a severity (1 to 4) using bank-style definitions, so the "close all high-severity issues before go-live" step can be shown.

E2E tests use the PIN path, so they need no biometric simulation and no test-only stubs. Biometric login is tested by hand on the Oppo phone and with the Simulator's simulated Face ID.

---

## 13. CI/CD and infrastructure

### 13.1 GitHub Actions

| Workflow | Runs on | Steps |
|---|---|---|
| `backend.yml` | push / PR touching `backend/` | Java 21 → `./mvnw verify` (unit + Testcontainers tests) → build Docker image |
| `mobile.yml` | touching `mobile/` | `npm ci` → lint → `tsc` → Jest |
| `admin.yml` | touching `admin/` | lint → type check → tests → `next build` |
| `codeql.yml` | weekly + PR | CodeQL for Java and TypeScript |
| `android-security.yml` | manual | Build release APK → MobSF scan → upload report |
| Dependabot | weekly | Dependency update PRs |

Branch protection: `main` needs passing checks. Commits follow **Conventional Commits** (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).

### 13.2 Running it

- **Local:** `docker compose up` starts MySQL, backend, Caddy (HTTPS) and admin. The app runs in the Simulator against `https://localhost:8443`.
- **Kubernetes (Milestone 5):** a `kind` cluster with Kustomize manifests: MySQL as a StatefulSet with a volume, backend Deployment with 2 replicas, readiness and liveness probes on Actuator, ConfigMaps and Secrets (Secrets generated from local files, never committed), admin Deployment, and an Ingress.

### 13.3 HTTPS and pinning locally *(builder's call)*

mkcert creates a local certificate authority and a certificate for `localhost`, `127.0.0.1` and `10.0.2.2` (how the Android emulator reaches the Mac). Its root is installed into the iOS Simulator (`xcrun simctl keychain booted add-root-cert`) and trusted by the Android debug build. The app pins the certificate's public key plus a backup key. A `dev-http` profile without pinning stays available for quick debugging.

---

## 14. Milestones

Each milestone ends with working software, passing CI, updated docs and a short demo. Estimates are Claude's build time plus Saiful's reading and review time.

### Milestone 0: Foundations *(about 1 evening)*
Repo, README skeleton, folder layout, Java 21 install, Spring Boot skeleton with `/actuator/health`, Expo app skeleton running in the Simulator, Next.js skeleton, Docker Compose with MySQL, first CI workflows.
**JD:** CI/CD toolchains, development tools.

### Milestone 1: Core banking *(about 3 evenings)*
Register, password login, OTP (mock outbox), accounts, transaction history with cursor pagination and FlashList, home dashboard, design tokens, money formatting, Problem Details errors, correlation IDs, OpenAPI-generated types.
**JD:** React Native, TypeScript, Java, REST/JSON, RDBMS, pixel-perfect UI.

### Milestone 2: Banking security *(about 3–4 evenings)*
`pocket-security` native module (Swift + Kotlin), device binding with cooling-off, app PIN quick login, optional biometrics (tested on the Oppo and the Simulator), hardware keys verified on the iPhone 11 Pro and the Oppo, refresh token rotation, idle and background lock, privacy overlay, HTTPS with Caddy + mkcert, certificate pinning, integrity signals, threat model.
**JD:** platform APIs, security, InfoSec standards.

### Milestone 3: Transfers *(about 2–3 evenings)*
Preview + masked name, transaction signing, idempotency, row locking, double-entry ledger, limits, receipt screen, status check after timeout, concurrency test.
**JD:** digital banking UX, digital banking applications.

### Milestone 4: Testing like a bank *(about 2–3 evenings)*
Maestro E2E flows, SIT and UAT documents, regression checklist, defect log, JMeter load test with results, MobSF + ZAP scans, VAPT-style report with fixes.
**JD:** automated tests, SIT, UAT, regression, VAPT, performance testing, JMeter.

### Milestone 5: Delivery *(about 3 evenings)*
Admin portal (Next.js), audit log viewer, Docker images, kind cluster with Kustomize, CodeQL and Dependabot, release checklist, BAU runbook, final README and decisions doc pass.
**JD:** CI/CD, DevOps, Kubernetes, microservices awareness, web frontend, BAU handover documentation, release planning.

**If the interview comes early:** Milestones 0–2 alone are a strong story.

---

## 15. Documents this project produces

| Document | Written in | Purpose |
|---|---|---|
| `README.md` | M0, updated every milestone | GitHub front page: what, why, screenshots, architecture, how to run, JD mapping |
| `docs/DECISIONS.md` | Started now, updated every milestone | Each decision: context, options, choice, why, consequences; plus limitations and future improvements |
| `docs/architecture.md` | M1 onwards | Diagrams and flows |
| `docs/learning/` | Every commit | Plain-language explanations for revision |
| `docs/security/threat-model.md`, `vapt-report.md` | M2, M4 | Security evidence |
| `docs/testing/*` | M4 | SIT, UAT, regression, defect log |
| `docs/operations/runbook.md`, `release-checklist.md` | M5 | BAU handover |

---

## 16. Left to the builder

- Exact library versions (latest stable at the time each part is created).
- Visual design details within the "calm banking" direction.
- Seed data (demo customers, names, starting balances).
- Exact limit values (kept in configuration).
- Internal folder names inside each feature.
- How E2E tests handle biometrics (see section 12).
- Whether Android is tested on every milestone or verified at the end of Milestones 2 and 4.

---

## 17. Glossary

| Term | Meaning |
|---|---|
| **App PIN** | A 6-digit code for this app only, checked by the server, always used together with the device key |
| **Audit log** | A permanent record of who did what and when |
| **BAU** | Business as usual: the support team running the system after the project ends |
| **BCrypt** | A slow, salted hashing algorithm for passwords |
| **Certificate pinning** | The app only trusts our server's specific public key, not any certificate a device happens to trust |
| **Cooling-off** | A waiting period after binding a new phone during which risky actions are limited |
| **Correlation ID** | A unique ID attached to one request so its logs can be found across systems |
| **Cursor pagination** | "Give me 20 items after this one" instead of "page 3"; stable when new items arrive |
| **Deadlock** | Two transactions each waiting for a lock the other holds |
| **`DECIMAL(19,2)`** | Exact decimal column: 19 digits total, 2 after the point |
| **Development build** | A custom build of your app with Expo's dev tools, which can include your own native code (unlike Expo Go) |
| **Device binding** | Registering one phone's key to the customer so only that phone can approve actions |
| **Double-entry ledger** | Every money movement is recorded twice, a debit and a matching credit, so the books always balance |
| **DTO** | Data transfer object: the shape of JSON going in or out of the API |
| **Idempotency key** | A unique ID per attempt; sending the same request twice has the same effect as once |
| **JWT** | JSON Web Token: a signed token that says who you are and expires |
| **Kustomize** | A way to write Kubernetes files once and adjust them per environment |
| **MASVS** | OWASP Mobile Application Security Verification Standard |
| **Maven Wrapper** | A script in the repo that downloads the right Maven version automatically |
| **New Architecture** | React Native's current internals: JSI, Fabric, TurboModules |
| **Problem Details** | A standard JSON format for API errors (RFC 9457) |
| **RASP** | Runtime application self-protection: commercial SDKs that detect tampering and hooking |
| **Records (Java)** | Short immutable data classes: `record Money(BigDecimal amount) {}` |
| **Refresh token rotation** | Each refresh gives a new refresh token and kills the old one |
| **Secure Enclave / Keystore** | Hardware areas in phones that create and use keys without exposing them |
| **Server Components** | React components that run only on the server (Next.js App Router) |
| **SIT / UAT** | System integration testing / user acceptance testing |
| **SPKI** | The public-key part of a certificate; what we pin |
| **Testcontainers** | Starts a real database in Docker during tests |
| **Transaction (database)** | A group of changes that either all happen or none do |
| **VAPT** | Vulnerability assessment and penetration testing |
