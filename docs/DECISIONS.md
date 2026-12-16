# Decisions, limitations and what comes next

This document explains **why Pocket Bank is built the way it is**, what was considered instead, where it falls short of a real bank, and what to improve next. Many decisions end with a short summary.

Each entry follows the same shape (a lightweight Architecture Decision Record):
- **Context:** the problem.
- **Options:** what was on the table.
- **Decision:** what we chose.
- **Why:** the reasoning.
- **Trade-off:** what we give up.
- **Revisit when:** what would change the answer.

New entries are added as each milestone makes decisions. Status of every entry below: **Accepted** (9 December 2026) unless marked otherwise.

## Contents

| # | Decision | Area |
|---|---|---|
| [D1](#d1-one-monorepo) | One monorepo | Structure |
| [D2](#d2-expo-development-build-not-bare-react-native-cli) | Expo development build, not bare React Native CLI | Mobile |
| [D3](#d3-spring-boot-4-for-the-backend) | Spring Boot 4 for the backend | Backend |
| [D4](#d4-java-21-lts) | Java 21 LTS | Backend |
| [D5](#d5-mysql-84-lts-not-postgresql) | MySQL 8.4 LTS, not PostgreSQL | Data |
| [D6](#d6-maven-not-gradle) | Maven, not Gradle | Backend |
| [D7](#d7-nextjs-for-the-staff-portal-not-angular) | Next.js for the staff portal, not Angular | Web |
| [D8](#d8-money-as-decimal192-bigdecimal-and-strings) | Money as `DECIMAL(19,2)`, `BigDecimal` and strings | Data |
| [D9](#d9-device-key--app-pin-biometrics-optional) | Device key + app PIN; biometrics optional | Security |
| [D10](#d10-no-login-tokens-on-disk-server-check-on-every-open) | No login tokens on disk; server check on every open | Security |
| [D11](#d11-one-device-per-customer-with-a-cooling-off-period) | One device per customer, with a cooling-off period | Security |
| [D12](#d12-access-tokens-es256-jwt-refresh-tokens-opaque-and-rotating) | Access tokens: ES256 JWT; refresh tokens: opaque and rotating | Security |
| [D13](#d13-double-entry-ledger-with-an-internal-funding-account) | Double-entry ledger with an internal funding account | Money |
| [D14](#d14-idempotency-keys-and-preview-based-signing-for-transfers) | Idempotency keys and preview-based signing for transfers | Money |
| [D15](#d15-pessimistic-row-locks-in-a-fixed-order) | Pessimistic row locks in a fixed order | Money |
| [D16](#d16-cursor-keyset-pagination-not-page-numbers) | Cursor (keyset) pagination, not page numbers | API |
| [D17](#d17-problem-details-errors-with-our-own-code) | Problem Details errors with our own `code` | API |
| [D18](#d18-contract-first-api-with-generated-typescript-types) | Contract-first API with generated TypeScript types | API |
| [D19](#d19-tanstack-query-for-server-data-zustand-for-app-state) | TanStack Query for server data, Zustand for app state | Mobile |
| [D20](#d20-transfers-only-between-pocket-bank-accounts) | Transfers only between Pocket Bank accounts | Scope |
| [D21](#d21-mock-otp-outbox-instead-of-sms) | Mock OTP outbox instead of SMS | Scope |
| [D22](#d22-local-ports-8090-and-3307) | Local ports 8090 and 3307 | Tooling |
| [D23](#d23-route-files-only-re-export-screens) | Route files only re-export screens | Mobile |
| [D24](#d24-the-build-refuses-the-wrong-java) | The build refuses the wrong Java | Backend |
| [D25](#d25-real-mysql-in-tests-via-testcontainers-not-h2) | Real MySQL in tests via Testcontainers, not H2 | Testing |
| [D26](#d26-tailwind-css-for-the-staff-portal) | Tailwind CSS for the staff portal | Web |
| [D27](#d27-vitest-for-the-portal-jest-for-the-app) | Vitest for the portal, Jest for the app | Testing |
| [D28](#d28-one-ci-workflow-per-app-with-path-filters) | One CI workflow per app, with path filters | CI |

Then: [Known limitations](#known-limitations) · [Future improvements](#future-improvements)

---

## D1. One monorepo

**Context:** Three apps (mobile, backend, admin) plus infrastructure and docs.
**Options:** one repo for everything; one repo per app.
**Decision:** one monorepo with `mobile/`, `backend/`, `admin/`, `infra/`, `docs/`.
**Why:** a reviewer sees the whole system in one place; API changes and the app changes that depend on them land in the same pull request; one set of docs.
**Trade-off:** CI needs path filters so a backend change doesn't rebuild the app; real banks usually split repos by team, with separate access control.
**Revisit when:** different teams own different parts, or the parts need separate release cycles and permissions.

> **In short:** "One repo, so a contract change and its client change ship together. In a bank I'd expect repos per team, with a shared API contract."

## D2. Expo development build, not bare React Native CLI

**Context:** We need React Native plus our own Swift/Kotlin code for secure keys.
**Options:** Expo with a development build; bare React Native CLI; Expo Go.
**Decision:** Expo development build (Continuous Native Generation: `ios/` and `android/` are generated, not committed).
**Why:** it's what the React Native team recommends for new apps; config plugins and the Expo Modules API make native code easier to write and keep upgradeable; still full native access (unlike Expo Go, which can't load custom native code).
**Trade-off:** less hand-editing of Podfile, Gradle and AppDelegate, which bare projects at banks often require; we depend on Expo's release cycle.
**Revisit when:** a required SDK (for example a commercial app-shielding product) needs native project changes that config plugins can't express.

> **In short:** "Expo with a dev build gives full native access, with generated native projects that stay upgradeable. I wrote the security module in Swift and Kotlin with the Expo Modules API."

## D3. Spring Boot 4 for the backend

**Context:** The backend holds money, so it needs mature transactions, security and data access.
**Options:** Spring Boot; Quarkus; Micronaut; Jakarta EE on an application server (WebSphere/WebLogic/Open Liberty); Node.js (NestJS).

| Option | For | Against |
|---|---|---|
| **Spring Boot** | Bank standard, huge ecosystem (Security, Data JPA, Actuator), easy hiring | Heavier startup and memory; annotation "magic" can hide behaviour |
| Quarkus / Micronaut | Fast startup, low memory, GraalVM native images | Smaller ecosystem, rarer in Malaysian banks |
| Jakarta EE on an app server | What many core bank systems run | Heavy, slow to develop, dated |
| NestJS | Same language as the app, fast to build | Not Java, which this project sets out to practise |

**Decision:** Spring Boot **4** (current line), not 3.
**Why:** banking standard; starting a new project on the current supported version avoids an upgrade on day one.
**Trade-off:** many banks still run Spring Boot 2 or 3, so some APIs (for example Jackson 3, Jakarta EE 11) differ from what a bank's codebase may use.
**Revisit when:** startup time and memory on Kubernetes matter more (consider Quarkus), or the team must match an existing Boot 3 estate.

> **In short:** "Spring Boot is the bank standard. For a core service I'd stay on Java and Spring; Node fits well as a backend-for-frontend layer."

## D4. Java 21 LTS

**Options:** 17, 21, 25 (all LTS).
**Decision:** Java 21.
**Why:** the version banks are moving to now; has records, pattern matching and virtual threads; supported by every tool we use.
**Trade-off:** Java 25 is newer.
**Revisit when:** the tooling and bank estates have moved to 25. Upgrading is a small change.

> **In short:** "Banks upgrade LTS to LTS, after it's proven. Upgrades are a risk and cost decision: every one needs full regression, SIT, UAT and change approval."

## D5. MySQL 8.4 LTS, not PostgreSQL

**Context:** PostgreSQL was the first choice for strictness; MySQL is one of the technologies this project sets out to practise.
**Decision:** MySQL 8.4 LTS.
**Why:** fits the project's learning goals; supports everything we need: `DECIMAL`, `CHECK` constraints (8.0.16+), window functions, row locking, Testcontainers.
**Trade-off:** fewer advanced features than PostgreSQL (partial indexes, richer JSON queries); `utf8mb4`, strict mode and UTC must be configured explicitly.
**Revisit when:** we need features MySQL lacks. JPA and Flyway keep most code portable; Oracle or DB2 would mainly change SQL dialect details in migrations.

> **In short:** "JPA and Flyway keep the code mostly database-neutral. Switching is mostly config plus dialect fixes in the migrations."

## D6. Maven, not Gradle

**Decision:** Maven with the Maven Wrapper (`./mvnw`).
**Why:** far more common in bank Java teams; `pom.xml` is declarative and easy to read; the wrapper pins the Maven version so nothing needs installing.
**Trade-off:** slower builds and less flexible scripting than Gradle.
**Revisit when:** build times grow or the build needs custom logic.

## D7. Next.js for the staff portal, not Angular

**Decision:** Next.js (App Router, TypeScript).
**Why:** reuses React and TypeScript from the app; Server Components let the portal call the API from the server, so staff tokens stay in `httpOnly` cookies and never reach browser JavaScript.
**Trade-off:** doesn't show Angular, which some teams use for internal portals.
**Revisit when:** demonstrating Angular matters more. The portal is small enough to rebuild in Angular as a side exercise.

## D8. Money as `DECIMAL(19,2)`, `BigDecimal` and strings

**Context:** Floating-point numbers can't represent most decimal fractions (`0.1 + 0.2 = 0.30000000000000004`).
**Options:** decimal columns + `BigDecimal` + strings in JSON; integer minor units (sen) everywhere.
**Decision:** `DECIMAL(19,2)` in MySQL, `BigDecimal` (scale 2) in Java, strings like `"1250.75"` in JSON and TypeScript; the app converts to `bigint` sen only for arithmetic.
**Why:** exact everywhere; readable in the database and in API responses; no JavaScript float ever touches an amount.
**Trade-off:** a little more code than integer sen; 2 decimals is enough for MYR but not for FX rates or interest calculations.
**Revisit when:** interest or FX arrives. Use `DECIMAL(19,4)` for rates and calculations, rounding to 2 only for posting.

> **In short:** "Never floats for money: `DECIMAL(19,2)` in the database, `BigDecimal` in Java, strings or minor units in JavaScript."

## D9. Device key + app PIN; biometrics optional

**Context:** Every login and transfer must prove *which phone* and *who is holding it*. The test iPhone's Face ID is broken, and many customers don't use biometrics.
**Options:**
1. Biometric-only device key (no biometrics → can't use the app).
2. Device key unlocked by the phone's own passcode.
3. **Device key (possession) + server-checked app PIN (knowledge); optional biometric key (inherence) replaces the PIN.**

**Decision:** option 3.
**Why:** two real factors on every session and transfer; works on any phone; the server can count wrong PINs and lock, which it can't do for the phone passcode; it's how Malaysian bank apps work. If the OS invalidates the biometric key (new fingerprint enrolled), the app falls back to the PIN without re-binding.
**Trade-off:** the PIN travels to the server (inside pinned HTTPS) and someone could watch it being typed; customers must remember another PIN.
**Revisit when:** moving to passkeys, or binding the PIN into the key itself (for example PIN-derived key wrapping) so the server never sees it.

> **In short:** "The device key proves the phone, the PIN or biometrics proves the person. Both are checked server-side on every session and every transfer."

## D10. No login tokens on disk; server check on every open

**Options:** keep a refresh token in Keychain and silently resume; or start every session with a fresh server challenge.
**Decision:** every app open, unlock or return from background does a server challenge-response (device key + PIN or biometrics). Tokens live in memory only.
**Why:** the only long-lived secrets on the phone are hardware-bound keys, so nothing usable can be copied off the disk or out of a backup.
**Trade-off:** a PIN or biometric prompt on every open (normal for bank apps); slightly more server traffic.
**Revisit when:** product wants "stay signed in" for low-risk views (for example a balance widget), which would need a separate, limited token.

## D11. One device per customer, with a cooling-off period

**Context:** Account takeover usually starts with binding the attacker's phone.
**Decision:** one active device per customer; binding a new phone revokes the old one and starts a 12-hour cooling-off, during which transfers are capped at RM 1,000.00 in total.
**Why:** modelled on Bank Negara Malaysia's 2022 anti-scam measures (one device for authentication, cooling-off after first enrolment, moving away from SMS OTP).
**Trade-off:** customers with two phones can't use both; a genuine new-phone customer is limited for 12 hours.
**Revisit when:** supporting tablets or a second device with lower privileges.

## D12. Access tokens: ES256 JWT; refresh tokens: opaque and rotating

**Options:** HS256 JWT (shared secret); RS256; ES256; opaque access tokens with introspection.
**Decision:** access tokens are ES256 JWTs (10 minutes); refresh tokens are random 256-bit strings, stored hashed on the server, bound to the device, rotated on every use, with reuse detection.
**Why:** ES256 is asymmetric (services can verify without being able to sign) with small keys and signatures; opaque refresh tokens can be revoked instantly; rotation plus reuse detection catches stolen refresh tokens.
**Trade-off:** JWTs can't be revoked before they expire, which is why they last only 10 minutes.
**Revisit when:** multiple backend services need tokens (add a key set endpoint, JWKS, and key rotation).

## D13. Double-entry ledger with an internal funding account

**Options:** update a balance column only; double-entry ledger.
**Decision:** every movement writes one transaction and two ledger entries (debit and credit) with `balance_after`. Opening deposits come from an internal `Pocket Bank Funding` account, which is allowed to go negative.
**Why:** the books always balance (total debits = total credits), every balance can be rebuilt from entries, and auditors can trace every ringgit.
**Trade-off:** more rows and more code than a single balance update.
**Revisit when:** never, for money. In a real bank the funding side would be general ledger accounts, not one internal account.

## D14. Idempotency keys and preview-based signing for transfers

**Context:** Mobile networks drop; a retried transfer must not pay twice, and a signed transfer must not be alterable.
**Decision:**
- Every transfer has an `Idempotency-Key` (UUID from the app). The server stores the response under it and replays the same response for the same key. A different request with the same key is rejected.
- The app first creates a **preview** (server-side, 5 minutes) that fixes the recipient. The device signs `previewId + fromAccountId + amount + idempotencyKey + signedAt`.

**Why:** retries are safe; when the app times out it asks for the result by key instead of paying again; the signature binds the exact amount and recipient; the app never sees a recipient's full account number when paying by mobile number.
**Trade-off:** an extra round trip (preview) and an idempotency table to clean up over time.
**Revisit when:** adding transfers to other banks (see future improvements); the same pieces carry over.

> **In short:** "The client sends an idempotency key; the server stores the result under it. A retry gets the stored result, so a timeout can never cause a double debit."

## D15. Pessimistic row locks in a fixed order

**Options:** optimistic locking (`@Version`, retry on conflict); pessimistic locking (`SELECT … FOR UPDATE`).
**Decision:** transfers lock both account rows with `SELECT … FOR UPDATE`, always in ascending ID order.
**Why:** balance updates on hot accounts conflict often; locking waits instead of failing and retrying. A fixed lock order makes deadlocks between two opposite transfers impossible.
**Trade-off:** concurrent transfers on the same account queue up; long transactions would hurt throughput (ours are milliseconds).
**Revisit when:** very hot accounts (for example a merchant receiving thousands of payments a second) need a different design, such as sub-accounts or asynchronous posting.

## D16. Cursor (keyset) pagination, not page numbers

**Decision:** history uses `?cursor=` built from the last item's `(created_at, id)`.
**Why:** with page numbers, a new transaction arriving while you scroll shifts every page, causing duplicates or skipped rows; `OFFSET` also gets slower the deeper you go. Keyset pages are stable and use the index directly. The `id` tie-breaker handles rows with the same timestamp.
**Trade-off:** you can't jump to "page 7".
**Revisit when:** staff need random access, in which case search filters work better than page numbers.

## D17. Problem Details errors with our own `code`

**Decision:** every error is RFC 9457 Problem Details plus a stable `code` (for example `INSUFFICIENT_FUNDS`) and the `correlationId`.
**Why:** a standard shape; the app picks the message by `code`, never by parsing English text; support finds the request in the logs by `correlationId`.
**Trade-off:** the error code list must be kept in sync between the backend and the app's message table.

## D18. Contract-first API with generated TypeScript types

**Decision:** the request and response for every endpoint are written in `docs/api/README.md` before the code; the backend publishes OpenAPI, a snapshot test fails if it changes unexpectedly, and the app's TypeScript types are generated from that snapshot.
**Why:** if the backend changes a field, the app stops compiling in CI instead of crashing on a customer's phone.
**Trade-off:** a regeneration step whenever the API changes.

## D19. TanStack Query for server data, Zustand for app state

**Options:** Redux Toolkit (+ RTK Query); TanStack Query + Zustand; React Context only.
**Decision:** TanStack Query for anything from the server; Zustand for small app state (session, preferences).
**Why:** server data needs caching, refetching, retries and invalidation, which TanStack Query does out of the box; app state is tiny and Zustand needs almost no boilerplate.
**Trade-off:** two libraries instead of one; Redux has more established conventions on very large teams.
**Revisit when:** the app grows to many teams sharing complex client state.

## D20. Transfers only between Pocket Bank accounts

**Decision:** recipients are Pocket Bank accounts, found by account number or registered mobile number.
**Why:** keeps the ledger self-contained and the milestone small enough to finish properly.
**Trade-off:** no interbank (DuitNow-style) transfers. How to add them is in [future improvements](#future-improvements) and spec section 9.7.

## D21. Mock OTP outbox instead of SMS

**Decision:** OTPs are stored as BCrypt hashes; the plain code is "sent" to an in-memory outbox readable only in the `dev` profile.
**Why:** no SMS provider costs or phone-number data; E2E tests can read the code.
**Trade-off:** doesn't exercise real SMS delivery, delays or SIM-swap risks. BNM's guidance moves banks away from SMS OTP for transactions anyway; Pocket Bank uses device signing + PIN for those, and OTP only for onboarding and recovery.

## D22. Local ports 8090 and 3307

**Decision:** backend on 8090, MySQL on host port 3307.
**Why:** 8080 and 8081 are commonly taken (another local server, Metro bundler), and 3306 by a locally installed MySQL. Clashing ports waste debugging time.

## D23. Route files only re-export screens

**Context:** Expo Router turns every `.tsx` file under `src/app/` into a route, test files included. A `src/app/index.test.tsx` would become a `/index.test` screen and pull the testing library into the app bundle.
**Decision:** each file in `src/app/` is a one-line re-export; the real screen and its test sit side by side in `src/features/<feature>/` (for example `WelcomeScreen.tsx` and `WelcomeScreen.test.tsx`).
**Why:** keeps the "tests next to the file" convention without shipping tests as routes, and keeps screens thin, as the mobile layering asks.
**Revisit when:** Expo Router ignores test files by default.

## D24. The build refuses the wrong Java

**Context:** this Mac's default Java is 17; the backend needs 21. A wrong JDK fails late with confusing compiler errors.
**Decision:** the Maven Enforcer plugin requires Java `[21,22)` (21 only: older fails to compile, newer could behave differently from CI) and stops the build with a message that says how to switch (`export JAVA_HOME=$(/usr/libexec/java_home -v 21)`). CI pins Temurin 21 in `setup-java`.
**Why:** fail fast with a fix, not twenty lines of `invalid target release`.
**Revisit when:** moving to Java 25 (future improvement 8): change `java.version` and `java.version.below` in `pom.xml`; the enforcer and the compiler follow.

> **In short:** "The build checks its own prerequisites, so a new joiner gets 'use Java 21, here's the command' instead of a stack trace."

## D25. Real MySQL in tests via Testcontainers, not H2

**Context:** integration tests need a database. An in-memory H2 is faster to start but is not MySQL.
**Decision:** Testcontainers starts a real `mysql:8.4` for tests, locally and in CI.
**Why:** SQL, constraints, locking and character sets behave exactly as in production; H2's "MySQL mode" differs in exactly the places banks care about (row locks, `CHECK`, collation).
**Trade-off:** tests need Docker and take a few seconds longer to start.
**Revisit when:** the suite gets slow enough to matter; then reuse one container across test classes rather than switch to H2.

> **In short:** "I test against the same database engine and version as production, so a passing test means the SQL really works."

## D26. Tailwind CSS for the staff portal

**Decision:** Tailwind CSS (the `create-next-app` default) for the admin portal's styling.
**Why:** utility classes keep styles next to the markup, no separate CSS files to name and keep in sync; it's the Next.js default, so there's nothing extra to set up or explain.
**Trade-off:** long `className` strings; a team new to Tailwind has a learning curve.
**Revisit when:** the portal adopts a component library (for example shadcn/ui, which is itself built on Tailwind).

## D27. Vitest for the portal, Jest for the app

**Decision:** Jest (with the `jest-expo` preset) in `mobile/`, Vitest in `admin/`. Both use Testing Library, so tests read the same.
**Why:** each is the framework's recommended runner: `jest-expo` mocks Expo's native modules, which Vitest can't; Vitest is faster for a web app and its config shares Vite's.
**Trade-off:** two test runners to know; small API differences (`vi.fn()` vs `jest.fn()`).
**Revisit when:** Expo supports Vitest officially.

## D28. One CI workflow per app, with path filters

**Decision:** `backend.yml`, `mobile.yml` and `admin.yml`, each running only when its folder (plus `.nvmrc` or its own workflow file) changes.
**Why:** a mobile change doesn't wait for the backend's Testcontainers suite; each check's name says which app broke.
**Trade-off:** a check that a path filter skipped never reports, so GitHub branch protection that *requires* it waits forever. Required checks must be set up with that in mind.
**Revisit when:** the apps share code (for example generated API types used by both mobile and admin); then that shared folder joins both filters.

---

## Known limitations

Honest list of where Pocket Bank is not production-grade. Each one answers "what would you do differently in a real bank?"

| Area | Limitation | What a real bank does |
|---|---|---|
| Runtime protection | Jailbreak/root checks are simple and easy to bypass | Commercial RASP / app shielding, plus Apple App Attest and Google Play Integrity verified on the server |
| Certificates | Local certificates from mkcert | Certificates from a real CA, a pin rotation calendar, backup pins shipped a release ahead |
| OTP | Mock outbox, no SMS | SMS/email provider, rate limits, SIM-swap checks; transaction approval in-app instead of SMS |
| Identity | No eKYC (ID card scan, liveness) | eKYC vendor meeting BNM's eKYC policy |
| Key management | JWT signing key in a file | HSM or cloud KMS, scheduled key rotation, JWKS endpoint |
| Fraud | Fixed limits only | Real-time fraud scoring, mule account screening, device risk, velocity rules |
| Staff controls | One `ADMIN` role; one person can freeze an account | Maker-checker (a second person approves), fine-grained roles, staff SSO |
| Data protection | Demo personal data, no PDPA process, no encryption at rest beyond defaults | Data classification, encryption at rest, retention and deletion policies |
| Availability | One MySQL instance, no backups, no DR | Replication, backups with restore drills, DR site and BCP tested regularly |
| Observability | Logs and health checks only | Central logging, metrics dashboards, tracing, alerting, on-call |
| Scale | Single backend service | Separate services per domain, message queues, rate limiting at a gateway |
| Payments | Internal transfers only | DuitNow / IBG / Rentas connections, settlement and reconciliation |
| Accessibility and language | English only | Bahasa Malaysia (and often Chinese and Tamil), full accessibility audit |
| Store release | Not published | App Store / Play review, phased rollout, forced-update mechanism, release notes |

## Future improvements

In rough priority order. Each one names what it adds to the story.

1. **Transfers to other banks (Milestone 6).** A mock payment network as a second service, a settlement account, asynchronous status (pending → completed / failed / reversed), and the outbox pattern so a crash can't lose a payment. Full steps in spec section 9.7. *Adds: microservices, async payments, reconciliation.*
2. **Server-verified device integrity.** App Attest (iOS) and Play Integrity (Android) verdicts checked on the backend, feeding a risk decision. *Adds: modern anti-tamper beyond local checks.*
3. **Maker-checker in the staff portal.** Freezes and device revocations need a second approver. *Adds: segregation of duties, which auditors look for.*
4. **Observability stack.** Prometheus and Grafana in the Kubernetes cluster, OpenTelemetry tracing from app to database. *Adds: production debugging story.*
5. **Push notifications for every transaction.** Customers spot fraud within seconds. *Adds: APNs / FCM, a standard bank feature.*
6. **Bahasa Malaysia.** Externalised strings with i18n. *Adds: localisation done properly.*
7. **Passkeys or PIN-bound keys.** Remove the PIN from the wire. *Adds: modern authentication.*
8. **Java 25 and newer Spring.** Planned upgrade with a full regression run, written up like a bank change request. *Adds: upgrade planning story.*
9. **Angular version of the staff portal.** *Adds: a second frontend framework.*
10. **Load and chaos testing in Kubernetes.** Kill pods during a JMeter run and prove no transfer is lost or doubled. *Adds: resilience evidence.*
