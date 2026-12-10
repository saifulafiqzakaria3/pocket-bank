<div align="center">

# Pocket Bank

**A small digital bank, built the way a real bank would build it.**

React Native app · Spring Boot API · Next.js staff portal · MySQL · Docker · Kubernetes

![React Native](https://img.shields.io/badge/React%20Native-Expo-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4-6DB33F?logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.4%20LTS-4479A1?logo=mysql&logoColor=white)
![Status](https://img.shields.io/badge/status-M0%20done%2C%20M1%20next-orange)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

> **Not a real bank.** All money is fake, all customers are demo data, and nothing here connects to a real payment network. This project is not affiliated with any bank.

## Why this exists

Most portfolio banking apps are a login screen and a balance. Pocket Bank goes further and tackles the parts that are hard in real mobile banking:

- **Money that is never wrong.** Exact decimals, a double-entry ledger, and transfers that can't charge twice even when the network drops.
- **Security that holds up to a pentest.** Device binding, keys in the Secure Enclave / Android Keystore, signed transactions, certificate pinning, session locks.
- **Delivery like a bank.** SIT and UAT test documents, a JMeter load test, a VAPT-style security report, CI/CD, Kubernetes, and a BAU handover runbook.

It's built as a learning project for a Senior Mobile Application Developer role in banking. Every feature maps to a responsibility in that kind of role (see [what it covers](#what-it-covers)).

## Features

| | Feature | Milestone | Status |
|---|---|---|---|
| 🏗 | Monorepo, health check, CI for all apps | M0 | ✅ Done |
| 🏦 | Register with OTP, password login, accounts, transaction history | M1 | ⏳ Next |
| 🔐 | Device binding, app PIN quick login, optional biometrics, pinning, session lock | M2 | ⏳ Planned |
| 💸 | Transfers by account or mobile number, signed and idempotent, with limits | M3 | ⏳ Planned |
| 🧪 | E2E tests, SIT/UAT documents, JMeter load test, VAPT-style report | M4 | ⏳ Planned |
| 🚀 | Staff portal, audit log, Docker images, Kubernetes, runbook | M5 | ⏳ Planned |

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Customer's phone"]
    APP["Pocket Bank app<br/>React Native + Expo"]
    SEC["pocket-security<br/>Swift + Kotlin<br/>Secure Enclave / Keystore"]
    APP --- SEC
  end
  subgraph Server["Backend"]
    PROXY["Caddy<br/>TLS"]
    API["Spring Boot API"]
    DB[("MySQL 8.4")]
    PROXY --> API --> DB
  end
  ADMIN["Staff portal<br/>Next.js"]
  APP -- "HTTPS, pinned" --> PROXY
  ADMIN -- "server-side calls" --> API
```

- The **app** never decides anything about money. It collects input, signs it with a key that never leaves the phone's secure hardware, and shows results.
- The **API** checks every rule again, moves money inside a database transaction, and writes an audit record.
- The **staff portal** has its own login and roles, and calls the API from the server so staff tokens never reach the browser.

More detail: [design spec](docs/superpowers/specs/2026-12-09-pocket-bank-design.md) · [API reference with request/response examples](docs/api/README.md) · [why it's built this way](docs/DECISIONS.md)

## How a transfer stays safe

```mermaid
sequenceDiagram
  participant App
  participant Key as Secure hardware
  participant API
  App->>API: Preview transfer (who, how much)
  API-->>App: Masked recipient name, previewId
  App->>Key: Sign previewId + amount (after PIN or biometrics)
  Key-->>App: Signature
  App->>API: Execute, with Idempotency-Key
  API->>API: Verify signature, lock both accounts,<br/>check limits, post debit + credit
  API-->>App: Receipt
  Note over App,API: If the network drops, the app asks for the result<br/>by its Idempotency-Key instead of paying twice
```

## Tech stack

| Layer | Choice |
|---|---|
| Mobile | React Native (New Architecture, Hermes) via Expo development build, TypeScript, Expo Router, TanStack Query, Zustand, React Hook Form + Zod, FlashList |
| Native | Custom Expo module in Swift and Kotlin for hardware-backed keys and signing |
| Backend | Spring Boot 4, Java 21, Spring Security (JWT, ES256), Spring Data JPA, Flyway, springdoc-openapi |
| Database | MySQL 8.4 LTS |
| Staff portal | Next.js (App Router), TypeScript |
| Infrastructure | Docker Compose, Caddy + mkcert (local HTTPS), Kubernetes on kind with Kustomize |
| CI/CD | GitHub Actions, CodeQL, Dependabot |
| Testing | JUnit 5, Testcontainers, Jest, React Native Testing Library, Maestro, JMeter, MobSF, OWASP ZAP |

Why each one, and what else was considered: [docs/DECISIONS.md](docs/DECISIONS.md).

## What it covers

| Banking mobile role responsibility | Where Pocket Bank shows it |
|---|---|
| Pixel-perfect, smooth UI on iOS and Android | Design tokens, accessible components, FlashList history (M1) |
| Deep platform integration | Swift + Kotlin module for Secure Enclave / Keystore keys and biometrics (M2) |
| Diagnose bugs and performance bottlenecks | Correlation IDs end to end, JMeter results, list performance (M1, M4) |
| Automated tests | Unit, integration with a real MySQL, E2E with Maestro (all milestones) |
| SIT, regression, UAT, VAPT, performance testing | Test documents, defect log with severities, MobSF + ZAP report, load test (M4) |
| Production deployment and release planning | Release checklist, staged rollout notes, Kubernetes deployment (M5) |
| Documentation before BAU handover | Runbook, architecture docs, API reference (M5) |
| Information security and regulatory awareness | Threat model, OWASP MASVS mapping, BNM-inspired device binding and cooling-off (M2) |
| Java, REST, JSON, RDBMS | Spring Boot API, MySQL schema with constraints, Problem Details errors (M1) |
| CI/CD, DevOps, Kubernetes | GitHub Actions, Docker images, kind cluster (M0, M5) |
| React, Next.js, TypeScript | Staff portal, strict TypeScript everywhere (M0, M5) |

## Getting started

**Prerequisites:** macOS with Xcode, Java 21 (Temurin), Node (version in `.nvmrc`), Docker Desktop. Android Studio for the Android build.

Run each step from the repo root, in its own terminal.

```bash
# 1. Database: MySQL 8.4 on localhost:3307
cp infra/.env.example infra/.env        # then set your own passwords in infra/.env
docker compose -f infra/docker-compose.yml up -d --wait mysql

# 2. Backend: http://localhost:8090/actuator/health
cd backend
SPRING_PROFILES_ACTIVE=dev JAVA_HOME=$(/usr/libexec/java_home -v 21) ./mvnw spring-boot:run

# 3. Mobile app in the iOS Simulator (first build takes 5–10 minutes)
cd mobile && npm ci
LANG=en_US.UTF-8 npm run ios            # CocoaPods needs a UTF-8 locale

# 4. Staff portal: http://localhost:3000
cd admin && npm ci && npm run dev
```

Each app has its own README with versions and checks: [backend](backend/README.md) · [mobile](mobile/README.md) · [admin](admin/README.md).

### Checks (the same ones CI runs)

| App | Command | CI check |
|---|---|---|
| Backend | `cd backend && ./mvnw verify` (needs Docker) | `backend / verify` |
| Mobile | `cd mobile && npm run lint && npm run typecheck && npm test` | `mobile / checks` |
| Admin | `cd admin && npm run lint && npm run typecheck && npm test && npm run build` | `admin / checks` |

### Milestone 0: what you'll see

<img src="docs/images/m0-welcome.png" alt="Pocket Bank Welcome screen in the iOS Simulator" width="260">

The app opens a Welcome screen, the backend answers `GET /actuator/health` with `db: UP`, and the staff portal shows its placeholder page.

## Repository layout

```
backend/            Spring Boot API (Maven)
mobile/             Expo React Native app (+ native security module from M2)
admin/              Next.js staff portal
infra/              Docker Compose (Caddy and Kubernetes manifests from M2/M5)
docs/               decisions, API reference, learning notes (testing, security, runbook later)
.github/workflows/  CI: one workflow per app
```

## Documentation

| Document | What's in it |
|---|---|
| [Design spec](docs/superpowers/specs/2026-12-09-pocket-bank-design.md) | What's being built and why, architecture, data model, security model |
| [API reference](docs/api/README.md) | Every endpoint with example requests and responses |
| [Decisions](docs/DECISIONS.md) | Why this way and not another, known limitations, what to improve next |
| [Roadmap](docs/superpowers/plans/2026-12-09-pocket-bank-roadmap.md) | Milestones, conventions, best practices |
| `docs/learning/` | Plain-language notes on every change, written as the project is built |

## License

[MIT](LICENSE)
