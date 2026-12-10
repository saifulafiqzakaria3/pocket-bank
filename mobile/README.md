# Pocket Bank mobile app

Expo (React Native) app for Pocket Bank customers. See the [main README](../README.md) for the whole system and [docs/api](../docs/api/README.md) for the backend it calls.

## Versions

| Tool         | Version                                    | Pinned in                       |
| ------------ | ------------------------------------------ | ------------------------------- |
| Node         | 26                                         | `../.nvmrc`                     |
| Expo SDK     | 58                                         | `package.json` (`expo`)         |
| React Native | 0.88 (New Architecture)                    | `package.json`                  |
| TypeScript   | 6.0 (`strict`, `noUncheckedIndexedAccess`) | `package.json`, `tsconfig.json` |

Generated with `create-expo-app` (default template) on 10 December 2026, then reset to a blank app.

## Run it

Needs Xcode and an iOS Simulator. This is a **development build**, not Expo Go (decision D2), so the first run compiles the native app (5–10 minutes).

```bash
npm ci
LANG=en_US.UTF-8 npm run ios
```

`LANG=en_US.UTF-8` matters: CocoaPods crashes with an `Encoding::CompatibilityError` when the shell has no UTF-8 locale.

`ios/` and `android/` are generated from `app.config.ts` and are not committed.

## Checks

```bash
npm test           # Jest + React Native Testing Library
npm run lint       # ESLint (expo config + prettier)
npm run typecheck  # tsc --noEmit
npm run format     # Prettier
```

## Layout

```
src/app/        routes (Expo Router). One-line re-exports only (decision D23)
src/features/   screens, hooks and components per feature, tests next to each file
assets/         icons and splash image
```
