# Pocket Bank admin portal

Next.js staff portal for Pocket Bank. See the [main README](../README.md) for the whole system and [docs/api](../docs/api/README.md) for the `/admin/v1` endpoints it will call.

## Versions

| Tool         | Version                      | Pinned in                          |
| ------------ | ---------------------------- | ---------------------------------- |
| Node         | 26                           | `../.nvmrc`                        |
| Next.js      | 16.5 (App Router, Turbopack) | `package.json`                     |
| React        | 19.3                         | `package.json`                     |
| Tailwind CSS | 4.3                          | `package.json`                     |
| Vitest       | 5.1 (jsdom)                  | `package.json`, `vitest.config.ts` |

Generated with `create-next-app` on 10 December 2026: TypeScript, ESLint, App Router, `src/` folder, Tailwind, import alias `@/*`.

## Run it

Port **3000**.

```bash
npm ci
npm run dev
```

## Checks

```bash
npm test           # Vitest + React Testing Library
npm run lint       # ESLint (Next.js config)
npm run typecheck  # tsc --noEmit
npm run build      # production build
```
