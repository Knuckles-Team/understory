# UNDERSTORY-ACCESS — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | UNDERSTORY-ACCESS-R001.1 | Unit | `buildConfig` with an environment record. | `extra.understory` holds the values and defaults. | `tests/app-config.test.js` |
| T-002 | UNDERSTORY-ACCESS-R001.2 | Unit and route. | missing or cleartext settings; the router with a failing deployment. | `CONFIG_MISSING` or `CONFIG_INVALID`; the problem screen and no tab. | `tests/config.test.ts`, `tests/session-gate.test.tsx` |
| T-003 | UNDERSTORY-ACCESS-R001.3 | Unit | authority file and domains through an injected reader. | network config scoped to the domains; typed refusals. | `tests/tls-trust.test.js` |
| T-004 | UNDERSTORY-ACCESS-R001.4 | Repository | every tracked file. | zero findings | `tests/public-text.test.js` |
| T-005 | UNDERSTORY-ACCESS-R002.1 | Unit | the published PKCE vector. | the expected challenge. | `tests/pkce.test.ts` |
| T-006 | UNDERSTORY-ACCESS-R002.2 | Unit | a fake discovery response. | endpoints, or `DISCOVERY_*` | `tests/discovery.test.ts` |
| T-007 | UNDERSTORY-ACCESS-R002.3 | Unit | URLs of four origins. | callback, allow or block. | `tests/authorize.test.ts` |
| T-008 | UNDERSTORY-ACCESS-R002.4 | Unit | callbacks with error, foreign state, no code. | typed refusals | `tests/authorize.test.ts` |
| T-009 | UNDERSTORY-ACCESS-R002.5 | Unit | a fake token endpoint. | the form fields and the stored tokens. | `tests/tokens.test.ts` |
| T-010 | UNDERSTORY-ACCESS-R002.6 | Unit | console spies during PKCE, exchange and refresh. | no console call. | `tests/tokens.test.ts` |
| T-011 | UNDERSTORY-ACCESS-R003.1 | Unit | two concurrent callers near expiry, fake clock. | one refresh request. | `tests/tokens.test.ts` |
| T-012 | UNDERSTORY-ACCESS-R003.2 | Unit | `invalid_grant`, then HTTP 503 | sign-out, then a kept session. | `tests/tokens.test.ts` |
| T-013 | UNDERSTORY-ACCESS-R003.3 | Unit | a stored session. | the store is empty after sign-out. | `tests/tokens.test.ts` |
| T-014 | UNDERSTORY-ACCESS-R004 | Route | the router with each session state. | the expected pathname. | `tests/session-gate.test.tsx` |

## Negative and boundary cases

The rows above cover invalid deployment settings, a foreign issuer, a foreign callback state and a missing code. They also cover a rejected or failed refresh and an authority file that holds a key.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| UNDERSTORY-ACCESS-R001.1 | UNDERSTORY-ACCESS-R001.2 | UNDERSTORY-ACCESS-R001.2 | n/a: build time, one process. | n/a: the config is built whole. | n/a: a rebuild repeats it. | n/a: no wait. | n/a: no caller identity. | n/a: no stored state. |
| UNDERSTORY-ACCESS-R001.2 | UNDERSTORY-ACCESS-R001.2 | UNDERSTORY-ACCESS-R001.2 | n/a: read once and cached. | n/a: one check. | n/a: a rebuild repeats it. | n/a: no wait. | n/a: no caller identity. | n/a: no stored state. |
| UNDERSTORY-ACCESS-R001.3 | UNDERSTORY-ACCESS-R001.3 | UNDERSTORY-ACCESS-R001.3 | n/a: build time, one process. | UNDERSTORY-ACCESS-R001.3 | n/a: prebuild regenerates. | n/a: no wait. | UNDERSTORY-ACCESS-R001.3 | n/a: prebuild regenerates the native project. |
| UNDERSTORY-ACCESS-R001.4 | UNDERSTORY-ACCESS-R001.4 | n/a: reads git only. | n/a: read only. | n/a: read only. | n/a: read only. | n/a: no wait. | n/a: no caller identity. | n/a: no stored state. |
| UNDERSTORY-ACCESS-R002.1 | n/a: no input. | n/a: platform crypto. | n/a: one pair per view. | n/a: pure. | UNDERSTORY-ACCESS-R002.4 | n/a: no wait. | n/a: no caller identity. | n/a: no stored state. |
| UNDERSTORY-ACCESS-R002.2 | UNDERSTORY-ACCESS-R002.2 | UNDERSTORY-ACCESS-R002.2 | UNDERSTORY-ACCESS-R002.2 | UNDERSTORY-ACCESS-R002.2 | UNDERSTORY-ACCESS-R002.2 | n/a: the platform request timeout applies. | UNDERSTORY-ACCESS-R002.2 | n/a: memory only. |
| UNDERSTORY-ACCESS-R002.3 | UNDERSTORY-ACCESS-R002.3 | UNDERSTORY-ACCESS-R002.2 | n/a: one view. | n/a: pure. | UNDERSTORY-ACCESS-R002.4 | n/a: no wait. | UNDERSTORY-ACCESS-R002.3 | n/a: no stored state. |
| UNDERSTORY-ACCESS-R002.4 | UNDERSTORY-ACCESS-R002.4 | UNDERSTORY-ACCESS-R002.4 | UNDERSTORY-ACCESS-R002.4 | n/a: pure. | UNDERSTORY-ACCESS-R002.4 | n/a: no wait. | UNDERSTORY-ACCESS-R002.4 | n/a: no stored state. |
| UNDERSTORY-ACCESS-R002.5 | UNDERSTORY-ACCESS-R002.5 | UNDERSTORY-ACCESS-R002.2 | n/a: one exchange per callback. | UNDERSTORY-ACCESS-R002.5 | UNDERSTORY-ACCESS-R002.4 | n/a: the platform request timeout applies. | UNDERSTORY-ACCESS-R002.5 | UNDERSTORY-ACCESS-R003.3 |
| UNDERSTORY-ACCESS-R002.6 | n/a: no input. | n/a: no dependency. | n/a: no shared state. | n/a: no effect. | n/a: no effect. | n/a: no wait. | UNDERSTORY-ACCESS-R002.6 | n/a: no stored state. |
| UNDERSTORY-ACCESS-R003.1 | n/a: no input. | UNDERSTORY-ACCESS-R003.2 | UNDERSTORY-ACCESS-R003.1 | UNDERSTORY-ACCESS-R003.2 | UNDERSTORY-ACCESS-R003.1 | UNDERSTORY-ACCESS-R003.1 | UNDERSTORY-ACCESS-R003.2 | n/a: same store key. |
| UNDERSTORY-ACCESS-R003.2 | n/a: no input. | UNDERSTORY-ACCESS-R003.2 | UNDERSTORY-ACCESS-R003.1 | UNDERSTORY-ACCESS-R003.2 | UNDERSTORY-ACCESS-R003.2 | n/a: the platform request timeout applies. | UNDERSTORY-ACCESS-R003.2 | n/a: same store key. |
| UNDERSTORY-ACCESS-R003.3 | n/a: no input. | n/a: local only. | n/a: one action. | n/a: the cache clears first. | UNDERSTORY-ACCESS-R003.3 | n/a: no wait. | n/a: the person ends their own session. | n/a: same store key. |
| UNDERSTORY-ACCESS-R004 | n/a: no input. | UNDERSTORY-ACCESS-R001.2 | n/a: one state at a time. | n/a: render only. | n/a: render only. | n/a: no wait. | UNDERSTORY-ACCESS-R004 | n/a: no stored state. |

## Quality and release proof

`npm run typecheck`, `npm run lint`, `npm test` and `npx expo-doctor` on the change. The on-device proof is a release APK signing in on the reference Android phone.
