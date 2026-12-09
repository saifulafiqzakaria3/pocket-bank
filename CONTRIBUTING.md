# Contributing to Pocket Bank

Pocket Bank is a learning project, but it's run like a bank team's repo. These rules keep the history readable and the code safe.

## Branches and pull requests

- `main` always builds and passes every check.
- Each milestone gets one branch and one pull request: `m<number>-<short-name>`, for example `m0-foundations`, `m1-core-banking`.
- Small fixes outside a milestone: `fix/<short-name>` or `docs/<short-name>`.
- A pull request merges only when CI is green and it has been reviewed.

## Commit messages: Conventional Commits

```
<type>(<optional scope>): <what changed, in the imperative>
```

| Type | Use for |
|---|---|
| `feat` | A new feature or endpoint |
| `fix` | A bug fix |
| `test` | Tests only |
| `refactor` | Code change that doesn't change behaviour |
| `docs` | Documentation only |
| `chore` | Tooling, dependencies, config |
| `ci` | GitHub Actions workflows |

Scopes: `backend`, `mobile`, `admin`, `infra`. Examples:

```
feat(backend): health endpoint with public liveness check
fix(mobile): stop double submit on the login button
ci: run backend tests on pull requests
```

One idea per commit. If the message needs "and", it's probably two commits.

## How each change is made

1. **Test first.** Write a test that fails, run it to see it fail, then write the code that makes it pass.
2. **Explain before committing.** Every commit gets a short write-up in `docs/learning/m<n>-<name>.md`: what it does, the syntax used, which best practice it follows and why, the API request and response if an endpoint changed, and one interview question. The template is in [the roadmap, section 5](docs/superpowers/plans/2026-12-09-pocket-bank-roadmap.md#5-the-explain-before-commit-routine).
3. **Run the checks** for the part you changed, then commit.

## Never commit

- Real secrets: `.env` files, private keys (`*.pem`, `*.key`, `*.p12`, `*.jks`, `*.keystore`), `backend/.secrets/`. Use `.env.example` files with fake values instead.
- Generated folders: `node_modules/`, `backend/target/`, `.next/`, `mobile/ios/`, `mobile/android/`.
- Real personal data. All demo customers are fictional.

If a secret is ever committed, treat it as leaked: rotate it first, then remove it from history.
