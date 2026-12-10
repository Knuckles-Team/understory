# UNDERSTORY-ACCESS — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The build reads the deployment from `UNDERSTORY_*` variables in `app.config.js` and passes TLS settings to one config plugin. The app validates the deployment in `src/lib/config.ts` before any screen renders. Sign-in uses PKCE S256 with endpoints from OIDC discovery. Tokens live in the platform secure store and refresh once near expiry.

## Technical Context

- **Language/Version**: TypeScript 6 (strict), Node 24 for build-time code
- **Primary Dependencies**: Expo SDK 58, expo-router, expo-secure-store, expo-crypto, react-native-webview
- **Storage**: platform secure store for tokens
- **Testing**: jest with the jest-expo preset and React Native Testing Library
- **Target Platform**: Android now, iOS later
- **Project Type**: mobile app
- **Performance Goals**: one discovery request per app run; one refresh per expiry window
- **Constraints**: no deployment fact in tracked files; no auth material in logs
- **Scale/Scope**: one person per device

## Constitution Check

- `R-I` The phone shows; arbora decides: pass. Sign-in talks only to the identity provider the door trusts.
- `R-II` Honest states: pass. Every refusal reaches a screen with its code.
- `R-III` A deployment is build-time configuration: pass. This spec implements it.
- `R-IV` Generated native projects stay generated: pass. TLS trust is a config plugin.

## Project Structure

```
app.config.js                    existing (rewritten)
plugins/with-tls-trust.js        new
src/lib/config.ts                existing (rewritten)
src/lib/auth/discovery.ts        new
src/lib/auth/authorize.ts        new
src/lib/auth/pkce.ts             existing
src/lib/auth/tokens.ts           existing
src/lib/auth/store.tsx           existing
src/app/_layout.tsx              existing
src/app/sign-in.tsx              existing
tests/app-config.test.js         new
tests/tls-trust.test.js          new
tests/config.test.ts             new
tests/public-text.test.js        new
tests/pkce.test.ts               new
tests/discovery.test.ts          new
tests/authorize.test.ts          new
tests/tokens.test.ts             new
tests/session-gate.test.tsx      new
```

## Phase 0: Research

Unknowns and their resolution are in [research.md](research.md).

## Phase 1: Design

1. **Owner.** understory owns the client side of sign-in; arbora owns the client declaration in the identity provider.
2. **Cohesion.** Deployment parsing, discovery, the authorization request and tokens change together and live in `src/lib/config.ts` and `src/lib/auth/`.
3. **Dependency direction.** Screens import `src/lib/auth`; `src/lib/auth` imports `src/lib/config`; nothing imports a screen.
4. **Interface depth.** none: the public surface is the concrete functions `getDeployment`, `getEndpoints`, `getFreshAccessToken` and the hook `useAuth`.
5. **Special cases.** Every unusable deployment is one `ConfigError` with a code; every bad callback is one typed refusal.
6. **State.** The session is an explicit state machine; see [data-model.md](data-model.md).
7. **Environment.** The door, the issuer, the client, the redirect, the scopes and the authority are configuration of this specified feature.

## Phase 2: Task approach

Tasks follow the rows, producer first. Configuration comes first, then discovery and PKCE, then the callback and exchange, then the lifecycle and the gate.

## Complexity Tracking

none

## Build contract

`npm run typecheck` (tsc strict), `npm run lint` (eslint, zero warnings), `npm test` (jest), `npx expo-doctor`. No suppression comments.

## Production caller chain

`RootLayout` (`src/app/_layout.tsx:83`) -> `Gate` (`src/app/_layout.tsx:45`) -> `deploymentProblem` (`src/app/_layout.tsx:23`) -> `getDeployment` (`src/lib/config.ts:86`). `SignIn` (`src/app/sign-in.tsx:22`) -> `createPkcePair` (`src/lib/auth/pkce.ts:65`) and `getEndpoints` (`src/lib/auth/discovery.ts:65`) -> `buildAuthorizationUrl` (`src/lib/auth/authorize.ts:10`) -> `validateCallback` (`src/lib/auth/authorize.ts:44`) -> `exchangeCode` (`src/lib/auth/tokens.ts:116`). The provider-specific endpoint paths and the committed certificate are deleted.

## Cross-repo seams

none
