---
name: understory-development
description: Use when you change the understory repository, the Expo and React Native phone app for Arbora. It covers setup, tests, gates and where code, specs and docs go. Not for using the app, and not for any other repository.
license: MIT
metadata:
  author: Knuckles-Team
  version: '0.1.0'
---

# understory development

## Owns and does not own

understory owns what a person sees and does on a phone: screens, navigation, sign-in on the device, secure token storage and honest loading, empty and error states. Spec prefix: `UNDERSTORY-`.

It reads data and sends effects only through Arbora's served operations, through the one client in `src/lib/arbora/client.ts`. It computes no decision and holds no record beyond the session, the chat thread and the activity baseline. An operation the app needs and Arbora does not serve is a row in Arbora, not client code. Route first with the [ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md).

## Setup

This repository has no bootstrap script. It needs Node.js 24 (CI uses 24) and npm.

```bash
npm ci
```

The app needs a development build because it uses native modules. The build steps and the deployment variables are in `README.md`. A deployment is build-time configuration; never commit one.

## Run and test

```bash
npm run typecheck                # tsc --noEmit
npm run lint                     # eslint, zero warnings
npm test                         # jest with the jest-expo preset
npm test -- tests/client.test.ts # one file
npx expo-doctor                  # dependency and config health
```

Run the type check, the lint and the tests before you call a change done. Expo breaks APIs between SDKs: read the `expo` major version in `package.json` and the matching versioned docs before touching an Expo or React Native API.

## Gates

```bash
uvx --from pre-commit==4.6.0 pre-commit run --config .config/pre-commit.yaml --all-files
```

The hooks are the spec standard, templates and trailers, wording, secrets, gitignore convergence, typecheck, lint and jest. Never bypass one with `--no-verify`, `SKIP=` or a suppression.

## Delivery contract

A row is delivered when it is fully implemented, wired to its production caller, every test level its test-spec names passes, the tests are bound to the row and the gates verify it. Full flow: `AGENTS.md`.

## Where things go

- Screens only in `src/app/`; every file there is a route. Other code stays outside it.
- The served-operation client and typed operations in `src/lib/arbora/`, sign-in in `src/lib/auth/`, the deployment in `src/lib/config.ts`.
- Shared primitives in `src/components/ui.tsx`; theme values in `src/theme/`.
- Tests in `tests/`, bound with a `// spec: UNDERSTORY-...` line above the test.
- Requirements in `specs/`; extend the owning row first (`git grep -n "<term>" -- specs`).
- This skill lives in `skills/understory-development`.

## Usual mistakes

- Editing `android/` or `ios/`. They are generated; change `app.json`, `app.config.js` or a config plugin.
- Committing a door URL, issuer, certificate, host name or address of a real deployment.
- A colour or spacing literal outside `src/theme/`. The design tests refuse it. Build from `src/components/ui.tsx`.
- A suppression such as `eslint-disable`, `@ts-ignore` or `@ts-expect-error`.
- Swallowing a refused read or inventing a value. Show the code and request id, or an honest empty state.
- Changing the process environment in a test. Tests use the jest fake clock.
- Adding a dependency with `npm install`. Use `npx expo install <package>` for the SDK-compatible version.
- Staging with `git add -A`, using `git stash`, or editing a shared checkout. Use `git worktree add` from `origin/main`; put `Spec:` directly above `Co-Authored-By:`.
