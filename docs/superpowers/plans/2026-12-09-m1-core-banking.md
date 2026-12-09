# Milestone 1: Core Banking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task in this session. Steps use checkbox (`- [ ]`) syntax for tracking. Before every commit, run the explain-before-commit routine from the [roadmap, section 5](2026-12-09-pocket-bank-roadmap.md#5-the-explain-before-commit-routine), including the request/response example from [`docs/api/README.md`](../../api/README.md) for any endpoint the commit adds.

**Goal:** A customer can register, verify an OTP, log in with email and password, see their savings account with an RM 10,000.00 opening deposit, and scroll their transaction history, in the iOS Simulator against the local backend.

**Architecture:** Backend first (Tasks B1–B15), then mobile (Tasks M1–M11), because the app's TypeScript types are generated from the backend's OpenAPI description. Backend features live in packages `common`, `customer`, `auth`, `account`, `audit`; each has controller → service → repository. The app keeps server data in TanStack Query and the access token in a Zustand store in memory.

**Tech Stack:** Spring Boot 4, Java 21, Spring Security OAuth2 Resource Server (JWT ES256, Nimbus), Spring Data JPA, Flyway, MySQL 8.4, Testcontainers, springdoc-openapi 3.x (the line for Spring Boot 4) · Expo Router, TanStack Query, Zustand, React Hook Form, Zod, FlashList, expo-secure-store, expo-crypto, openapi-typescript, openapi-fetch, Jest, React Native Testing Library.

**Spec:** [`docs/superpowers/specs/2026-12-09-pocket-bank-design.md`](../specs/2026-12-09-pocket-bank-design.md). Contract: [`docs/api/README.md`](../../api/README.md). Conventions and best practices (BP1–BP24): [roadmap](2026-12-09-pocket-bank-roadmap.md).

## Global Constraints

- Everything in the [M0 plan's Global Constraints](2026-12-09-m0-foundations.md#global-constraints) still applies (ports 8090/3307, Java 21, no secrets).
- Money: `DECIMAL(19,2)` columns, `BigDecimal` scale 2 in Java, strings like `"1250.75"` in JSON and TypeScript. Never floats.
- Time: UTC in the database and API; displayed in `Asia/Kuala_Lumpur`.
- JSON and error shapes exactly as in `docs/api/README.md` (Problem Details + `code` + `correlationId`).
- Opening deposit: **RM 10,000.00**, description `Opening deposit`, counterparty shown as `Pocket Bank`.
- OTP: 6 digits, 5 minutes, 3 attempts. Password lockout: 5 failures → 15 minutes. Access token: ES256, 10 minutes, issuer `pocket-bank`.
- Passwords: 10–128 characters. Full name: 3–100 characters.
- Transaction reference: `PB` + `yyMMdd` (Malaysia date) + 6 random characters from `A–Z0–9`, unique.
- Account numbers: 12 digits, prefix `1000`, last digit is a Luhn check digit.
- History page size: default 20, max 50, newest first.
- In M1, login always returns `AUTHENTICATED` with an access token only (device binding and refresh tokens arrive in M2).

## Review Focus

1. **Amounts typed with commas, spaces or 3 decimals** (`"1,250.5"`, `" 50 "`, `"10.555"`): the app normalises the first two and rejects the third; the backend rejects anything with more than 2 decimals. Pinned in Task M2 and Task B8.
2. **The same email in different case or with spaces** (`" Aminah@Example.COM "`): treated as the same customer, so it's a duplicate, and login works with either. Pinned in Tasks B5, B9, B11.
3. **Malaysian mobile numbers in different formats** (`012-345 6789`, `0123456789`, `60123456789`, `+60 12 345 6789`): all stored as `+60123456789` and detected as duplicates; non-Malaysian numbers rejected. Pinned in Tasks B5, B9.
4. **Several transactions with the same timestamp** (seeded or bulk-posted): pagination never skips or repeats one. Pinned in Task B13.
5. **Double-tapping Register or Log in, or two registrations racing**: one request from the app; a race on the server returns `409 ALREADY_REGISTERED`, never a 500. Pinned in Tasks M7, M8, B9.

---

## Backend

### Task B1: Correlation IDs

**Files:**
- Create: `backend/src/main/java/com/pocketbank/common/web/CorrelationIdFilter.java`, `backend/src/main/resources/logback-spring.xml`
- Test: `backend/src/test/java/com/pocketbank/common/web/CorrelationIdFilterTest.java`

**Interfaces:**
- Produces: header name constant `CorrelationIdFilter.HEADER = "X-Correlation-Id"`; MDC key `CorrelationIdFilter.MDC_KEY = "correlationId"` (read by B2 and B6).

- [ ] **Step 1: Write the failing tests** (`@WebMvcTest` with a tiny test controller, or a plain filter unit test with `MockHttpServletRequest`)
  - `generatesIdWhenMissing`: response header `X-Correlation-Id` matches a UUID pattern.
  - `echoesValidIncomingId`: request header `3b1f4c2e-8f0a-4c55-9e0a-1f2b3c4d5e6f` → same value in response.
  - `replacesInvalidIncomingId`: request header `"><script>` → response has a fresh UUID instead (never echo untrusted text into logs).
  - `clearsMdcAfterRequest`: after `doFilter` returns, `MDC.get("correlationId")` is `null`.
- [ ] **Step 2: Run to see them fail.** `./mvnw -q test -Dtest=CorrelationIdFilterTest` → FAIL (class missing).
- [ ] **Step 3: Implement `CorrelationIdFilter extends OncePerRequestFilter`**, registered first in the chain (`@Order(Ordered.HIGHEST_PRECEDENCE)`); accept only UUID-shaped values; put in MDC; `finally` remove from MDC. `logback-spring.xml`: console pattern includes `%X{correlationId}`; JSON encoder not needed yet.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): correlation ID filter and logging`

### Task B2: Problem Details errors

**Files:**
- Create: `common/error/ErrorCode.java`, `common/error/ApiException.java`, `common/error/GlobalExceptionHandler.java`, `common/error/ProblemDetailsWriter.java` (used by security handlers)
- Modify: `common/security/SecurityConfig.java` (entry point + access denied handler)
- Test: `common/error/GlobalExceptionHandlerTest.java`

**Interfaces:**
- Produces:
  - `enum ErrorCode` with every code in the API reference's table, each holding `HttpStatus status`, `String title`, and a type slug (`INSUFFICIENT_FUNDS` → `https://pocketbank.dev/errors/insufficient-funds`).
  - `class ApiException extends RuntimeException` — `ApiException(ErrorCode code, String detail)` and `ApiException(ErrorCode code, String detail, Map<String, Object> properties)` (properties become extra JSON fields, e.g. `attemptsRemaining`, `lockedUntil`).
  - `ProblemDetailsWriter#write(HttpServletResponse, ErrorCode, String detail)` for filters and security handlers.

- [ ] **Step 1: Write the failing tests** (`@WebMvcTest` with a test-only controller that throws each case):
  - `apiExceptionBecomesProblemDetails`: throwing `ApiException(INSUFFICIENT_FUNDS, "…")` → 422, `Content-Type: application/problem+json`, JSON has `type`, `title`, `status`, `detail`, `instance`, `code: "INSUFFICIENT_FUNDS"`, `correlationId` equal to the response header.
  - `extraPropertiesAreIncluded`: `ApiException(INVALID_OTP, "…", Map.of("attemptsRemaining", 2))` → JSON `attemptsRemaining: 2`.
  - `beanValidationErrorsListFields`: POST `{}` to a `@Valid` record endpoint → 422 `VALIDATION_FAILED`, `errors[*].field` contains the missing fields.
  - `malformedJson`: body `{` → 422 `VALIDATION_FAILED`.
  - `unknownRoute`: → 404 `NOT_FOUND` problem JSON (needs a valid token or a permitted test path).
  - `unexpectedException`: a `RuntimeException("db password is hunter2")` → 500 `INTERNAL_ERROR`, and the response body does **not** contain `hunter2`.
  - `missingTokenIsProblemJson`: GET a protected path with no token → 401 `UNAUTHENTICATED` problem JSON.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement** `GlobalExceptionHandler` as `@RestControllerAdvice extends ResponseEntityExceptionHandler`, building `ProblemDetail` and setting `code`, `correlationId` (from MDC) and extra properties; log 5xx with stack trace, 4xx at `info` without. Wire `ProblemDetailsWriter` into `SecurityConfig` as the `AuthenticationEntryPoint` (`UNAUTHENTICATED`) and `AccessDeniedHandler` (`FORBIDDEN`).
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): RFC 9457 problem details with error codes`

### Task B3: Database schema V1

**Files:**
- Create: `backend/src/main/resources/db/migration/V1__core_banking_schema.sql`, `V2__internal_funding_account.sql`
- Test: `backend/src/test/java/com/pocketbank/SchemaMigrationTest.java`

**Interfaces:**
- Produces tables (all `ENGINE=InnoDB`, `utf8mb4`, UUIDs as `BINARY(16)`, timestamps `TIMESTAMP(6)` in UTC):
  - `customers` (id, full_name, email UNIQUE, mobile_number UNIQUE, password_hash, status ENUM `PENDING_VERIFICATION`/`ACTIVE`/`LOCKED`/`FROZEN`, type ENUM `CUSTOMER`/`INTERNAL`, failed_login_count, locked_until NULL, created_at, updated_at, version)
  - `accounts` (id, customer_id FK, account_number CHAR(12) UNIQUE, type ENUM `SAVINGS`/`INTERNAL`, name, currency CHAR(3), balance DECIMAL(19,2), status ENUM `ACTIVE`/`FROZEN`/`CLOSED`, created_at, updated_at, version; `CHECK (type = 'INTERNAL' OR balance >= 0)`; `CHECK (currency = 'MYR')`)
  - `transactions` (id, reference UNIQUE, from_account_id FK, to_account_id FK, amount DECIMAL(19,2) `CHECK (amount > 0)`, description VARCHAR(40), status ENUM `COMPLETED`/`FAILED`, created_at)
  - `ledger_entries` (id, transaction_id FK, account_id FK, direction ENUM `DEBIT`/`CREDIT`, amount, balance_after, created_at; INDEX `(account_id, created_at, id)`)
  - `otp_challenges` (id, customer_id FK, purpose ENUM `REGISTRATION`/`DEVICE_BINDING`/`PIN_RESET`, code_hash, expires_at, attempts, max_attempts, verified_at NULL, created_at)
  - `audit_logs` (id, actor_type ENUM `CUSTOMER`/`ADMIN`/`SYSTEM`, actor_id, action, target, details JSON, ip, correlation_id, created_at; INDEX `(created_at)`)
- V2 inserts the internal customer `Pocket Bank` (type `INTERNAL`) and its internal account `100000000000` named `Pocket Bank Funding`, balance `0.00`. Its UUID is fixed and exposed as `InternalAccounts.FUNDING_ACCOUNT_ID`.

- [ ] **Step 1: Write the failing tests** (`@SpringBootTest` + `TestcontainersConfiguration`, `JdbcTemplate`):
  - `migrationsApplyCleanly`: Flyway reports versions 1 and 2 applied.
  - `customerBalanceCannotGoNegative`: updating a `SAVINGS` account balance to `-0.01` throws `DataIntegrityViolationException`.
  - `internalAccountMayGoNegative`: updating the funding account to `-10000.00` succeeds.
  - `storesNonAsciiNames`: inserting full name `林伟华` and `Nurul ‘Ain` reads back identical.
  - `emailIsUnique`: a second customer with the same email fails.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Write the two migrations.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): core banking schema with constraints`

### Task B4: Entities and repositories

**Files:**
- Create: `customer/Customer.java`, `customer/CustomerStatus.java`, `customer/CustomerRepository.java`, `account/Account.java`, `account/AccountRepository.java`, `account/Transaction.java`, `account/LedgerEntry.java`, `account/TransactionRepository.java`, `account/LedgerEntryRepository.java`, `auth/otp/OtpChallenge.java`, `auth/otp/OtpChallengeRepository.java`, `audit/AuditLog.java`, `audit/AuditLogRepository.java`, `common/persistence/UuidBinaryConverter` (only if Hibernate's native `UUID` ↔ `BINARY(16)` mapping isn't used), `common/time/ClockConfig.java`
- Test: `account/AccountRepositoryTest.java`

**Interfaces:**
- Produces:
  - `CustomerRepository#findByEmail(String email): Optional<Customer>`, `#existsByEmailOrMobileNumber(String email, String mobile): boolean`
  - `AccountRepository#findByCustomerIdAndType(UUID customerId, AccountType type): List<Account>`, `#findByIdAndCustomerId(UUID id, UUID customerId): Optional<Account>`, `#findByIdForUpdate(UUID id): Optional<Account>` (`@Lock(PESSIMISTIC_WRITE)`)
  - Entities use `@Version` for optimistic locking where updated; no setters for IDs; `BigDecimal` balance.
  - A `java.time.Clock` bean (UTC). Every class that needs "now" injects `Clock` (testable time).
- [ ] **Step 1: Write the failing test** `findByIdForUpdateReturnsLockedRow` (loads the funding account inside a transaction) and `findByCustomerIdAndTypeIgnoresOthers`.
- [ ] **Step 2: Run to see it fail.**
- [ ] **Step 3: Implement the entities and repositories.** `ddl-auto=validate` must pass against the V1 schema.
- [ ] **Step 4: Run all backend tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): JPA entities and repositories`

### Task B5: Normalising and masking helpers

**Files:**
- Create: `common/text/Emails.java`, `common/text/MalaysianMobileNumbers.java`, `common/text/Masking.java`, `account/AccountNumberGenerator.java`, `account/TransactionReferenceGenerator.java`
- Test: matching `*Test.java` files (plain JUnit, no Spring)

**Interfaces:**
- Produces:
  - `Emails.normalize(String raw): String` (trim + lower-case, `Locale.ROOT`)
  - `MalaysianMobileNumbers.normalize(String raw): String` → E.164; throws `IllegalArgumentException` for non-Malaysian or invalid numbers
  - `Masking.name(String fullName): String`, `Masking.mobile(String e164): String`, `Masking.accountNumber(String accountNumber): String`
  - `AccountNumberGenerator#next(): String`
  - `TransactionReferenceGenerator#next(): String` (uses `Clock`, Malaysia date)
- [ ] **Step 1: Write the failing tests**
  - Emails: `" Aminah@Example.COM "` → `"aminah@example.com"`.
  - Mobile: each of `"012-345 6789"`, `"0123456789"`, `"60123456789"`, `"+60123456789"`, `"+60 12 345 6789"` → `"+60123456789"`; `"011-2345 6789"` → `"+601123456789"`; `"12345"`, `"+6591234567"`, `"03-2345 6789"` (landline) → `IllegalArgumentException`.
  - Masking: `"Lim Wei Hong"` → `"Lim W*** H***"`; `"Aminah binti Yusof"` → `"Aminah b*** Y***"`; `"+60123456789"` → `"+60 12-*** 6789"`; `"100012345678"` → `"•••• 5678"`.
  - Account numbers: 1,000 generated values are all 12 digits, start with `1000`, and pass a Luhn check.
  - References: with a fixed clock at `2026-12-08T17:30:00Z` (01:30 on 9 Dec in Malaysia) → starts with `PB261209`, total length 14, suffix matches `[A-Z0-9]{6}`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.** Use `SecureRandom` for generated values.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): email, mobile, masking and number generators`

### Task B6: Audit log

**Files:**
- Create: `audit/AuditService.java`, `audit/AuditAction.java`, `audit/ActorType.java`
- Test: `audit/AuditServiceTest.java`

**Interfaces:**
- Produces:
  - `AuditService#record(ActorType actorType, String actorId, AuditAction action, String target, Map<String, Object> details): void` — joins the caller's transaction (if the business change rolls back, so does its audit row).
  - `AuditService#recordIndependently(...)` same parameters — `@Transactional(propagation = REQUIRES_NEW)`, for failures (failed logins must be recorded even though the request fails).
  - `AuditAction` values for M1: `CUSTOMER_REGISTERED`, `OTP_VERIFIED`, `OTP_FAILED`, `ACCOUNT_OPENED`, `LOGIN_SUCCEEDED`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `LOGOUT`.
  - The correlation ID is read from MDC; IP from the current request when present.
- [ ] **Step 1: Write the failing tests** `recordJoinsCallerTransaction` (caller rolls back → no row), `recordIndependentlySurvivesRollback` (caller rolls back → row exists), `storesCorrelationIdFromMdc`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): append-only audit log`

### Task B7: OTP service and dev outbox

**Files:**
- Create: `auth/otp/OtpService.java`, `auth/otp/OtpPurpose.java`, `auth/otp/OtpSender.java`, `auth/otp/DevOtpOutbox.java`, `auth/otp/DevOtpOutboxController.java`
- Test: `auth/otp/OtpServiceTest.java`, `auth/otp/DevOtpOutboxControllerTest.java`

**Interfaces:**
- Produces:
  - `OtpService#issue(Customer customer, OtpPurpose purpose): IssuedOtp` — `record IssuedOtp(UUID challengeId, Instant expiresAt, String maskedMobileNumber)`
  - `OtpService#verify(UUID challengeId, String code): VerifiedOtp` — `record VerifiedOtp(UUID challengeId, UUID customerId, OtpPurpose purpose)`; throws `ApiException` `INVALID_OTP` (with `attemptsRemaining`), `OTP_EXPIRED`, `OTP_ATTEMPTS_EXCEEDED`, `NOT_FOUND`; a verified challenge can't be verified again (`NOT_FOUND`).
  - `interface OtpSender { void send(String mobileNumber, OtpPurpose purpose, UUID challengeId, String code); }`
  - `DevOtpOutbox implements OtpSender`, `@Profile({"dev", "test"})`, in memory, newest first, max 200 items; `GET /api/v1/dev/otp-outbox?mobileNumber=` (permitted without a token; bean exists only in `dev`/`test`, so it's 404 elsewhere).
  - Codes: 6 digits from `SecureRandom`, stored only as a BCrypt hash.
- [ ] **Step 1: Write the failing tests** (fixed `Clock`):
  - `issueStoresHashNotCode`: the `code_hash` column never equals the code.
  - `verifyAcceptsCorrectCodeOnce`; second verify → `NOT_FOUND`.
  - `wrongCodeCountsDown`: wrong → `INVALID_OTP` with `attemptsRemaining` 2, then 1; third wrong → `OTP_ATTEMPTS_EXCEEDED`; the correct code afterwards still fails.
  - `expiresAfterFiveMinutes`: clock + 5 min 1 s → `OTP_EXPIRED`.
  - `outboxEndpointReturnsCodesForMobile` (profile `test`): shape matches the API reference.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): OTP challenges with mock SMS outbox`

### Task B8: Ledger posting

**Files:**
- Create: `account/LedgerService.java`, `account/InternalAccounts.java`
- Test: `account/LedgerServiceTest.java`

**Interfaces:**
- Produces: `LedgerService#post(UUID fromAccountId, UUID toAccountId, BigDecimal amount, String description, Instant postedAt): Transaction` — `@Transactional(propagation = MANDATORY)` (the caller owns the transaction); locks both accounts with `findByIdForUpdate` in ascending UUID order (BP20); writes one `transactions` row and two `ledger_entries` rows (DEBIT on sender, CREDIT on receiver, each with `balance_after`); throws `ApiException(INSUFFICIENT_FUNDS)` when a non-internal sender would go below zero; throws `IllegalArgumentException` when `amount` ≤ 0 or `amount.scale() > 2`. Used by B9 (opening deposit), B15 (seed data) and M3 (transfers).
- [ ] **Step 1: Write the failing tests**
  - `postMovesMoneyAndWritesTwoEntries`: funding → customer `10000.00`; balances `-10000.00` and `10000.00`; entries DEBIT/CREDIT with matching `balance_after`.
  - `ledgerAlwaysBalances`: after several posts, sum of CREDIT minus sum of DEBIT across all entries is `0.00`.
  - `rejectsOverdraft`: customer with `50.00` sends `50.01` → `INSUFFICIENT_FUNDS`, balances unchanged.
  - `rejectsBadAmounts`: `0.00`, `-1.00`, `10.555` → `IllegalArgumentException`.
  - `requiresExistingTransaction`: calling outside a transaction → `IllegalTransactionStateException`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): double-entry ledger posting with row locks`

### Task B9: Registration and OTP verification endpoints

**Files:**
- Create: `customer/RegistrationController.java`, `customer/RegistrationService.java`, `customer/dto/RegisterRequest.java`, `customer/dto/RegisterResponse.java`, `auth/otp/OtpController.java`, `auth/otp/dto/VerifyOtpRequest.java`, `auth/otp/dto/VerifyOtpResponse.java`, `account/AccountOpeningService.java`
- Modify: `SecurityConfig` (permit `POST /api/v1/auth/register`, `POST /api/v1/auth/otp/verify`)
- Test: `customer/RegistrationApiTest.java`

**Interfaces:**
- Consumes: B5 helpers, B6 `AuditService`, B7 `OtpService`, B8 `LedgerService`.
- Produces:
  - `record RegisterRequest(@NotBlank @Size(min=3,max=100) String fullName, @NotBlank @Email String email, @NotBlank String mobileNumber, @NotBlank @Size(min=10,max=128) String password)`
  - `record RegisterResponse(UUID customerId, UUID otpChallengeId, Instant otpExpiresAt, String maskedMobileNumber)`
  - `record VerifyOtpRequest(@NotNull UUID otpChallengeId, @Pattern(regexp="\\d{6}") String code)`, `record VerifyOtpResponse(UUID otpChallengeId, OtpPurpose purpose, String status)`
  - `AccountOpeningService#openSavingsAccount(Customer customer): Account` — creates the `SAVINGS` account named `Pocket Savings` and posts the RM 10,000.00 opening deposit from the funding account.
  - Request/response exactly as in the API reference.
- [ ] **Step 1: Write the failing tests** (full Spring context, Testcontainers, HTTP client):
  - `registerReturns201WithChallenge`: body shape as documented; customer row `PENDING_VERIFICATION`; email stored lower-case; mobile stored `+60123456789`; password stored as a BCrypt hash.
  - `duplicateEmailDifferentCaseIs409`: second register with `AMINAH@example.com` → 409 `ALREADY_REGISTERED`.
  - `duplicateMobileOtherFormatIs409`: `0123456789` after `012-345 6789` → 409.
  - `concurrentDuplicateRegistrationIs409Not500`: two parallel requests with the same email → one 201, one 409.
  - `invalidFieldsAre422WithFieldList`: bad email, short password, landline number → `errors` lists `email`, `password`, `mobileNumber`.
  - `verifyRegistrationOpensFundedAccount`: code from the dev outbox → 200 `VERIFIED`; customer `ACTIVE`; one `SAVINGS` account with balance `10000.00`; one CREDIT ledger entry `Opening deposit`; audit rows `CUSTOMER_REGISTERED`, `OTP_VERIFIED`, `ACCOUNT_OPENED`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.** Map a unique-constraint `DataIntegrityViolationException` to `ALREADY_REGISTERED`. Verification and account opening run in one transaction.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): customer registration with OTP verification`

### Task B10: JWT access tokens

**Files:**
- Create: `auth/token/JwtProperties.java`, `auth/token/JwtKeys.java`, `auth/token/TokenService.java`, `auth/token/AccessToken.java`, `auth/CurrentCustomer.java`, `scripts/generate-dev-keys.sh`
- Modify: `SecurityConfig` (resource server with the public key; `/api/v1/**` needs scope `customer` except the permitted auth and dev paths)
- Test: `auth/token/TokenServiceTest.java`, `auth/token/JwtSecurityTest.java`, `src/test/java/com/pocketbank/TestJwtKeysConfiguration.java`

**Interfaces:**
- Produces:
  - `@ConfigurationProperties("pocketbank.jwt") record JwtProperties(String issuer, Duration accessTokenTtl, Path privateKeyPath, Path publicKeyPath)` — defaults `pocket-bank`, `PT10M`.
  - `JwtKeys` loads an EC P-256 key pair from PEM files (dev: `backend/.secrets/jwt-private.pem`, `jwt-public.pem`, created by `scripts/generate-dev-keys.sh` with `openssl`); tests use an in-memory key pair from `TestJwtKeysConfiguration`.
  - `TokenService#issueAccessToken(UUID customerId, UUID deviceId): AccessToken` — `record AccessToken(String value, Instant expiresAt)`; claims `iss`, `sub` (customer ID), `did` (device ID), `scope: "customer"`, `jti`, `iat`, `exp`; header `alg: ES256`, `kid`.
  - `CurrentCustomer#id(): UUID` (from the authenticated JWT), injected into controllers.
- [ ] **Step 1: Write the failing tests**
  - `issuedTokenVerifiesWithPublicKey` and has the claims above.
  - `protectedEndpointAcceptsValidToken`.
  - `expiredTokenIs401` (issue with a clock 11 minutes in the past).
  - `tokenSignedByOtherKeyIs401`.
  - `adminScopeCannotCallCustomerApi` (token with `scope: "admin"` → 403 `FORBIDDEN`).
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement** with Spring Security's `NimbusJwtEncoder`/`NimbusJwtDecoder`. The private key path is read from config, never committed.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): ES256 JWT access tokens`

### Task B11: Password login, lockout and logout

**Files:**
- Create: `auth/LoginController.java`, `auth/LoginService.java`, `auth/dto/LoginRequest.java`, `auth/dto/LoginResponse.java`, `auth/dto/TokensResponse.java`
- Modify: `SecurityConfig` (permit `POST /api/v1/auth/login`; `POST /api/v1/auth/logout` authenticated)
- Test: `auth/LoginApiTest.java`

**Interfaces:**
- Produces:
  - `record LoginRequest(@NotBlank @Email String email, @NotBlank String password, @NotNull UUID deviceId)`
  - `record LoginResponse(String status, TokensResponse tokens)` (M2 adds the `DEVICE_BINDING_REQUIRED` fields; keep `@JsonInclude(NON_NULL)`)
  - `record TokensResponse(String accessToken, Instant accessTokenExpiresAt, String tokenType)` (M2 adds refresh fields)
- [ ] **Step 1: Write the failing tests** (fixed clock):
  - `loginReturnsAccessToken`: shape as documented; email typed `" Aminah@Example.COM "` also works.
  - `wrongPasswordAndUnknownEmailLookTheSame`: both 401 `INVALID_CREDENTIALS` with identical `title` and `detail`.
  - `fiveFailuresLockForFifteenMinutes`: 5 wrong → 5th response is 423 `ACCOUNT_LOCKED` with `lockedUntil` = now + 15 min; correct password while locked → still 423; clock + 15 min → 200.
  - `successResetsFailureCount`.
  - `unverifiedCustomerGets403`: `CUSTOMER_NOT_VERIFIED`.
  - `failedLoginIsAudited`: `LOGIN_FAILED` row exists even though the request failed.
  - `logoutReturns204AndIsAudited`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.** For an unknown email, still run one BCrypt check against a fixed dummy hash so response time doesn't reveal whether the email exists (BP14).
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): password login with lockout`

### Task B12: Profile and accounts endpoints

**Files:**
- Create: `customer/MeController.java`, `customer/dto/MeResponse.java`, `account/AccountController.java`, `account/AccountService.java`, `account/dto/AccountResponse.java`, `account/dto/AccountListResponse.java`
- Test: `account/AccountApiTest.java`, `customer/MeApiTest.java`

**Interfaces:**
- Produces:
  - `GET /api/v1/me` → `record MeResponse(UUID customerId, String fullName, String email, String maskedMobileNumber, Object device, Object limits)` (`device` and `limits` are `null` in M1, typed properly in M2/M3).
  - `GET /api/v1/accounts` → `record AccountListResponse(List<AccountResponse> items)`; `record AccountResponse(UUID accountId, String accountNumber, String type, String name, String currency, @JsonFormat(shape = STRING) BigDecimal balance, String status)`.
  - `AccountService#requireOwnedAccount(UUID customerId, UUID accountId): Account` — throws `NOT_FOUND` for accounts that don't exist **or** belong to someone else (used by B13 and M3).
- [ ] **Step 1: Write the failing tests**: `meReturnsProfile` (mobile masked, `device` null); `accountsReturnsOnlyOwnAccounts` (two customers, each sees one); `balanceIsAStringWithTwoDecimals` (`"10000.00"`, not `10000` or `1.0E4`); `internalFundingAccountNeverListed`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): profile and accounts endpoints`

### Task B13: Transaction history with cursor pagination

**Files:**
- Create: `account/TransactionHistoryService.java`, `account/HistoryCursor.java`, `account/dto/TransactionItemResponse.java`, `account/dto/TransactionPageResponse.java`
- Modify: `account/AccountController.java`, `account/LedgerEntryRepository.java` (keyset query)
- Test: `account/TransactionHistoryApiTest.java`, `account/HistoryCursorTest.java`

**Interfaces:**
- Produces:
  - `GET /api/v1/accounts/{accountId}/transactions?limit&cursor` → `record TransactionPageResponse(List<TransactionItemResponse> items, String nextCursor)`; `record TransactionItemResponse(UUID transactionId, String reference, String direction, String amount, String balanceAfter, String counterpartyName, String description, Instant postedAt)`.
  - `HistoryCursor.encode(Instant createdAt, UUID entryId): String` / `HistoryCursor.decode(String): HistoryCursor` (base64url JSON; throws `ApiException(VALIDATION_FAILED)` when malformed).
  - Repository keyset query: entries for the account where `(created_at, id) < (:createdAt, :id)`, ordered `created_at DESC, id DESC`, `limit + 1` rows (the extra row tells us whether a next page exists).
  - Counterparty: the other ledger entry's account owner, masked with `Masking.name`; the funding account shows `Pocket Bank`.
- [ ] **Step 1: Write the failing tests**
  - `pagesThroughAllEntries`: 45 entries → pages of 20, 20, 5; last `nextCursor` is `null`; no ID appears twice; order is newest first.
  - `sameTimestampEntriesAreNotSkipped`: 25 entries with the **same** `created_at` → limit 10 → 3 pages, 25 unique IDs.
  - `otherCustomersAccountIs404`.
  - `limitOutOfRangeIs422`: `limit=0`, `limit=51`.
  - `tamperedCursorIs422`.
  - `itemShapeMatchesContract`: amounts as strings, `direction`, masked counterparty, `postedAt` in UTC `Z` format.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): transaction history with keyset pagination`

### Task B14: OpenAPI contract snapshot

**Files:**
- Modify: `backend/pom.xml` (springdoc 3.x), `application.yml` (`springdoc.api-docs.enabled=false`), `application-dev.yml` and test config (enabled)
- Create: `docs/api/openapi.json` (generated), `backend/src/test/java/com/pocketbank/OpenApiSnapshotTest.java`

**Interfaces:**
- Produces: committed `docs/api/openapi.json`, the input to the mobile type generator (Task M4).
- [ ] **Step 1: Write the failing test** `openApiMatchesCommittedSnapshot`: fetch `/v3/api-docs`, pretty-print with sorted keys, compare to `docs/api/openapi.json`. When the system property `openapi.update=true` is set, write the file instead of comparing. On mismatch, fail with the message `API contract changed. Review it, then run: ./mvnw test -Dtest=OpenApiSnapshotTest -Dopenapi.update=true`.
- [ ] **Step 2: Run to see it fail** (file doesn't exist).
- [ ] **Step 3: Add springdoc; annotate controllers with `@Tag` and `@Operation(summary=…)`; error responses documented with `@ApiResponse` using `ProblemDetail`.** Generate the snapshot with the update flag and review it against `docs/api/README.md`.
- [ ] **Step 4: Run the test without the flag.** → PASS.
- [ ] **Step 5: Commit** `feat(backend): OpenAPI contract snapshot`

### Task B15: Dev seed data

**Files:**
- Create: `common/dev/DevDataSeeder.java`
- Modify: `README.md` (dev logins)

**Interfaces:**
- Consumes: `RegistrationService`/`AccountOpeningService`, `LedgerService`.
- Produces (profile `dev` only, runs once when no `CUSTOMER` rows exist):
  - `aminah@example.com` / `correct-horse-battery`, `Aminah binti Yusof`, `+60123456789`
  - `wei.hong@example.com` / `correct-horse-battery`, `Lim Wei Hong`, `+60198765432`
  - 60 transfers between them over the last 90 days (amounts 5.00–300.00, descriptions like `Lunch`, `Grab`, `Rent share`), posted with back-dated `postedAt`; both balances stay positive.
- [ ] **Step 1: Write the failing test** `seederCreatesDemoDataOnceInDevProfile` (`@ActiveProfiles({"test","dev"})`): two customers, ≥ 60 transactions, running the seeder twice doesn't duplicate.
- [ ] **Step 2: Run to see it fail.**
- [ ] **Step 3: Implement** as an `ApplicationRunner` with `@Profile("dev")`.
- [ ] **Step 4: Run all backend tests** `./mvnw verify` → PASS. Then start the backend with the dev profile and log in with `curl` using the seeded user; show the request and response.
- [ ] **Step 5: Commit** `feat(backend): dev seed customers and history`

---

## Mobile

### Task M1: Design tokens and UI kit

**Files:**
- Create: `mobile/src/ui/theme.ts`, `mobile/src/ui/useTheme.ts`, `mobile/src/ui/Screen.tsx`, `mobile/src/ui/AppText.tsx`, `mobile/src/ui/Button.tsx`, `mobile/src/ui/TextField.tsx`, `mobile/src/ui/AmountText.tsx`, `mobile/src/ui/ErrorBanner.tsx`, `mobile/src/ui/index.ts`
- Test: `Button.test.tsx`, `TextField.test.tsx`, `AmountText.test.tsx`

**Interfaces:**
- Produces:
  - `theme` with `light` and `dark` palettes (tokens: `background`, `surface`, `text`, `textMuted`, `primary`, `onPrimary`, `danger`, `success`, `border`), `spacing` (4-point scale), `radius`, `typography` (sizes and weights; amounts use `fontVariant: ['tabular-nums']`).
  - `useTheme(): Theme` (follows the system light/dark setting).
  - `<Button title onPress variant="primary"|"secondary" loading? disabled? />`
  - `<TextField label value onChangeText error? secureTextEntry? keyboardType? autoComplete? testID? />`
  - `<AmountText amount: string hidden?: boolean />` (uses `formatMYR` from M2)
  - `<ErrorBanner message onRetry? />`
- [ ] **Step 1: Write the failing tests**
  - Button: when `loading`, shows an activity indicator, is disabled (`accessibilityState.disabled` true) and pressing does not call `onPress`.
  - TextField: `error="Required"` renders the message with `accessibilityRole="alert"`; the input's accessible name is the `label`.
  - AmountText: `amount="1250.75"` → `RM 1,250.75`; `hidden` → `RM ••••` and accessible label `Balance hidden`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests, lint, typecheck.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): design tokens and core UI components`

### Task M2: Money helpers

**Files:**
- Create: `mobile/src/lib/money/money.ts`
- Test: `mobile/src/lib/money/money.test.ts`

**Interfaces:**
- Produces:
  - `parseAmountInput(raw: string): string | null` → normalised 2-decimal string or `null`
  - `formatMYR(amount: string): string`
  - `toSen(amount: string): bigint`
- [ ] **Step 1: Write the failing tests**
  - `parseAmountInput`: `"1,250.5"` → `"1250.50"`; `" 50 "` → `"50.00"`; `"0.1"` → `"0.10"`; `"10.555"` → `null`; `"abc"` → `null`; `""` → `null`; `"-5"` → `null`; `"1e3"` → `null`.
  - `formatMYR`: `"1250.75"` → `"RM 1,250.75"`; `"0.00"` → `"RM 0.00"`; `"-150.00"` → `"-RM 150.00"`; `"10000000.00"` → `"RM 10,000,000.00"`.
  - `toSen`: `"0.10"` + `"0.20"` as sen → `30n` (the float trap, avoided).
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement** with string and `BigInt` operations only; format the integer part with `Intl.NumberFormat('en-MY')` on the `BigInt`.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): exact money parsing and formatting`

### Task M3: Config and device ID

**Files:**
- Create: `mobile/src/lib/config.ts`, `mobile/src/lib/device/deviceId.ts`
- Modify: `mobile/app.config.ts` (`extra.apiBaseUrl` from `process.env.API_BASE_URL`, default `http://localhost:8090`), `mobile/.env.example`
- Test: `mobile/src/lib/device/deviceId.test.ts`

**Interfaces:**
- Produces: `config.apiBaseUrl: string`; `getOrCreateDeviceId(): Promise<string>` (UUID from `expo-crypto`, stored in `expo-secure-store` under `pocketbank.deviceId`).
- [ ] **Step 1: Write the failing tests** (SecureStore mocked): first call creates and stores a UUID; second call returns the same value without creating a new one.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.** Install `expo-secure-store`, `expo-crypto`, `expo-constants` with `npx expo install`. Document in the README that the Android emulator uses `http://10.0.2.2:8090`.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): config and persistent device ID`

### Task M4: Generated API types and the API client

**Files:**
- Create: `mobile/src/lib/api/schema.d.ts` (generated), `mobile/src/lib/api/client.ts`, `mobile/src/lib/api/ApiError.ts`
- Modify: `mobile/package.json` (`"api:types": "openapi-typescript ../docs/api/openapi.json -o src/lib/api/schema.d.ts"`)
- Test: `mobile/src/lib/api/client.test.ts`

**Interfaces:**
- Consumes: `docs/api/openapi.json` (B14), `config.apiBaseUrl` (M3), session store (M5; inject a `getAccessToken` and `onUnauthenticated` function to avoid a circular import).
- Produces:
  - `class ApiError extends Error { code: string; status: number; correlationId?: string; details: Record<string, unknown> }` with `code: "NETWORK_ERROR"` for network failures.
  - `createApiClient(deps: { getAccessToken(): string | null; onUnauthenticated(): void }): Client<paths>` (openapi-fetch) and a default `api` instance wired in M5.
  - Middleware: adds `X-Correlation-Id` (new UUID per request) and `Authorization: Bearer …` when a token exists; turns `application/problem+json` responses into thrown `ApiError`s; calls `onUnauthenticated` on 401 `UNAUTHENTICATED`.
- [ ] **Step 1: Write the failing tests** (mocked `fetch`): sends both headers; a 422 problem body throws `ApiError` with `code` `INSUFFICIENT_FUNDS` and the `correlationId`; `fetch` rejecting → `ApiError` `NETWORK_ERROR`; 401 `UNAUTHENTICATED` calls `onUnauthenticated` once; a typed call to `/api/v1/accounts` compiles and returns typed `items`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.** Run `npm run api:types` first.
- [ ] **Step 4: Run tests and typecheck.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): typed API client from OpenAPI`

### Task M5: Session store and query client

**Files:**
- Create: `mobile/src/lib/session/sessionStore.ts`, `mobile/src/lib/query/queryClient.ts`, `mobile/src/lib/api/index.ts` (default `api` instance)
- Test: `mobile/src/lib/session/sessionStore.test.ts`

**Interfaces:**
- Produces:
  - `useSessionStore` (Zustand, **not persisted**): `{ accessToken: string | null; accessTokenExpiresAt: string | null; signIn(tokens: { accessToken: string; accessTokenExpiresAt: string }): void; signOut(): void }`; `signOut` also calls `queryClient.clear()`.
  - `queryClient` (TanStack Query): `retry` only for `NETWORK_ERROR` and 5xx, max 2; `staleTime` 30 s.
- [ ] **Step 1: Write the failing tests**: `signIn` stores the token; `signOut` clears the token and the query cache; the store has no persistence middleware (state resets on a fresh import).
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): in-memory session store and query client`

### Task M6: Navigation structure and route guard

**Files:**
- Create: `mobile/src/app/(auth)/_layout.tsx`, `(auth)/welcome.tsx`, `(app)/_layout.tsx`, `(app)/index.tsx` (placeholder home)
- Modify: `mobile/src/app/_layout.tsx` (providers: `QueryClientProvider`, `SafeAreaProvider`)
- Move: `src/app/index.tsx` → `src/app/(auth)/welcome.tsx` (and its test)
- Test: `mobile/src/app/navigation.test.tsx` (uses `renderRouter` from `expo-router/testing-library`)

**Interfaces:**
- Produces routes: `/welcome`, `/login`, `/register`, `/verify-otp`, `/` (home), `/accounts/[accountId]`.
- [ ] **Step 1: Write the failing tests**: signed out at `/` → redirected to `/welcome`; signed in at `/welcome` → redirected to `/`; Welcome shows **Log in** and **Open an account** buttons that go to `/login` and `/register`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement** with `<Redirect href=… />` in the group layouts based on `useSessionStore`.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): auth and app route groups with guard`

### Task M7: Register and verify OTP screens

**Files:**
- Create: `mobile/src/features/auth/schemas.ts`, `features/auth/errorMessages.ts`, `features/auth/useRegister.ts`, `features/auth/useVerifyOtp.ts`, `features/auth/RegisterForm.tsx`, `features/auth/OtpForm.tsx`, `src/app/(auth)/register.tsx`, `src/app/(auth)/verify-otp.tsx`
- Test: `RegisterForm.test.tsx`, `OtpForm.test.tsx`, `errorMessages.test.ts`

**Interfaces:**
- Produces:
  - `registerSchema` (Zod) mirroring the backend rules (name 3–100, email, Malaysian mobile pattern, password 10–128).
  - `messageFor(error: ApiError): string` with copy for every M1 code, falling back to `Something went wrong. Please try again. (Ref: <first 8 chars of correlationId>)`.
  - `useRegister()` / `useVerifyOtp()` — TanStack `useMutation` wrappers around the typed client.
  - After register: navigate to `/verify-otp` with `otpChallengeId`, `maskedMobileNumber`, `purpose=REGISTRATION`. After verify: `router.replace('/login')` with a success message.
- [ ] **Step 1: Write the failing tests**
  - Register: empty submit shows field errors and makes no request; valid submit calls the mutation **once** even when **Create account** is pressed twice quickly; `ALREADY_REGISTERED` shows "This email or mobile number is already registered. Try logging in."
  - OTP: accepts only 6 digits; `INVALID_OTP` with `attemptsRemaining: 2` shows "Incorrect code. 2 attempts left."; `OTP_EXPIRED` shows "This code has expired." and a **Start again** button.
  - `messageFor` unknown code → fallback with the short reference.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement** with `react-hook-form` + `@hookform/resolvers/zod`; the button is disabled while the mutation is pending.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): registration and OTP verification screens`

### Task M8: Login screen

**Files:**
- Create: `mobile/src/features/auth/useLogin.ts`, `features/auth/LoginForm.tsx`, `src/app/(auth)/login.tsx`
- Test: `LoginForm.test.tsx`

**Interfaces:**
- Consumes: `getOrCreateDeviceId` (M3), `useSessionStore.signIn` (M5), `messageFor` (M7).
- Produces: `useLogin()` mutation; on `AUTHENTICATED` → `signIn(tokens)` → `router.replace('/')`.
- [ ] **Step 1: Write the failing tests**: sends `deviceId` with the request; `INVALID_CREDENTIALS` → "Email or password is incorrect."; `ACCOUNT_LOCKED` with `lockedUntil` `2026-12-09T03:30:00Z` → "Too many attempts. Try again after 11:30 AM." (Malaysia time); double tap → one request; password field is `secureTextEntry` and `autoComplete="password"`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): password login screen`

### Task M9: Home dashboard

**Files:**
- Create: `mobile/src/features/accounts/useAccounts.ts`, `features/accounts/useMe.ts`, `features/accounts/AccountCard.tsx`, `features/accounts/HomeScreen.tsx`, `mobile/src/lib/preferences/preferencesStore.ts`
- Modify: `mobile/src/app/(app)/index.tsx`
- Test: `HomeScreen.test.tsx`, `preferencesStore.test.ts`

**Interfaces:**
- Produces:
  - `useAccounts()` → `useQuery(['accounts'])`; `useMe()` → `useQuery(['me'])`.
  - `usePreferencesStore`: `{ hideBalances: boolean; toggleHideBalances(): void }`, persisted with Zustand `persist` + `@react-native-async-storage/async-storage` (not sensitive, per spec 8.3).
  - `<AccountCard account onPress />` → navigates to `/accounts/[accountId]`.
- [ ] **Step 1: Write the failing tests**: shows "Hi, Aminah" (first word of `fullName`) and `RM 10,000.00`; the eye button hides balances (`RM ••••`) and the choice survives a re-render; loading state shows a skeleton with `accessibilityLabel="Loading accounts"`; error state shows `ErrorBanner` with **Try again** that refetches; pull-to-refresh refetches; **Log out** calls the logout endpoint then `signOut()`.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): home dashboard with balances`

### Task M10: Account detail and transaction history

**Files:**
- Create: `mobile/src/features/accounts/useTransactions.ts`, `features/accounts/TransactionRow.tsx`, `features/accounts/TransactionList.tsx`, `mobile/src/lib/time/formatDate.ts`, `src/app/(app)/accounts/[accountId].tsx`
- Test: `TransactionRow.test.tsx`, `TransactionList.test.tsx`, `formatDate.test.ts`

**Interfaces:**
- Produces:
  - `useTransactions(accountId: string)` → `useInfiniteQuery` with `queryKey ['transactions', accountId]`, `initialPageParam: undefined`, `getNextPageParam: (last) => last.nextCursor ?? undefined`.
  - `formatPostedAt(iso: string): string` in `Asia/Kuala_Lumpur`, e.g. `"2026-12-09T02:41:07Z"` → `"9 Dec 2026, 10:41 AM"`.
  - `<TransactionList accountId />` uses `FlashList`; `onEndReached` fetches the next page only when `hasNextPage && !isFetchingNextPage`.
- [ ] **Step 1: Write the failing tests**
  - Row: DEBIT `150.00` shows `-RM 150.00` and CREDIT shows `+RM 10,000.00`; accessible label reads "Debit RM 150.00 to Lim W*** H***, 9 Dec 2026, 10:41 AM".
  - List: renders the first page; firing `onEndReached` twice quickly triggers **one** next-page request; no more requests when `nextCursor` is `null`; empty page shows "No transactions yet."
  - `formatPostedAt`: a UTC time on the evening of 8 Dec shows 9 Dec in Malaysia.
- [ ] **Step 2: Run to see them fail.**
- [ ] **Step 3: Implement.** Install `@shopify/flash-list` with `npx expo install`.
- [ ] **Step 4: Run tests.** → PASS.
- [ ] **Step 5: Commit** `feat(mobile): transaction history with infinite scroll`

### Task M11: End-to-end check, docs and pull request

**Files:**
- Modify: `README.md`, `docs/DECISIONS.md`, `docs/architecture.md` (create), `docs/learning/m1-core-banking.md`, `docs/api/README.md` (any drift found)

- [ ] **Step 1: Manual run-through in the Simulator** (backend on 8090 with the dev profile, seeded):
  1. Register a new customer → read the OTP from `GET /api/v1/dev/otp-outbox` → verify → log in → see RM 10,000.00 → open the account → see "Opening deposit".
  2. Log in as `aminah@example.com` → scroll the 60+ seeded transactions to the end; no duplicates, smooth scrolling.
  3. Wrong password 5 times → locked message.
  4. Turn on dark mode and the largest text size → everything readable.
  Save screenshots to `docs/images/m1-*.png`.
- [ ] **Step 2: Run every check**: `./mvnw verify` (backend), `npm run lint && npm run typecheck && npm test` (mobile and admin). → all PASS.
- [ ] **Step 3: Update docs**: README status and screenshots; `architecture.md` with the request flow for login and history; DECISIONS entries (keyset pagination, ES256, funding account, random references, AsyncStorage for preferences only); learning notes complete.
- [ ] **Step 4: Commit** `docs: milestone 1 README, architecture and decisions`
- [ ] **Step 5: Push the branch and open the PR** `Milestone 1: Core banking`; CI green; merge after Saiful's review.
