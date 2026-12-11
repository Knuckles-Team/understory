# UNDERSTORY-DESIGN — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | UNDERSTORY-DESIGN-R001 | Unit | a fixture token payload with light values and dark overrides. | light and dark roles, dp scales, converted colours. | `tests/design-tokens.test.js` |
| T-002 | UNDERSTORY-DESIGN-R001.1 | Unit | a payload without a required token; an unreadable payload file. | `TOKENS_MISSING`; `TOKENS_SOURCE_UNREADABLE`; no write. | `tests/design-tokens.test.js` |
| T-003 | UNDERSTORY-DESIGN-R001.2 | Unit | a committed file that differs from the output. | `TOKENS_DRIFT`. | `tests/design-tokens.test.js` |
| T-004 | UNDERSTORY-DESIGN-R002 | Unit | the light and dark themes. | every listed pair at or above its target. | `tests/design-theme.test.tsx` |
| T-005 | UNDERSTORY-DESIGN-R003 | Component | a light system scheme; a stored pick. | light under System; the pick kept and applied. | `tests/design-theme.test.tsx` |
| T-006 | UNDERSTORY-DESIGN-R004 | Component | each of the seven states. | seven distinct words; the alert role on two. | `tests/design-ui.test.tsx` |
| T-007 | UNDERSTORY-DESIGN-R005 | Screen | a refused first read; a later refusal; a 403 scope refusal. | no empty state; Error. or Denied. with code and request id. | `tests/runs.test.tsx`, `tests/design-ui.test.tsx` |
| T-008 | UNDERSTORY-DESIGN-R006 | Source scan | every file under `src/`. | no colour literal outside `src/theme/`. | `tests/design-tokens.test.js` |
| T-009 | UNDERSTORY-DESIGN-R007 | Config | `app.json`. | the font plugin with four weights and the icon font; default orientation; automatic appearance. | `tests/design-tokens.test.js` |
| T-010 | UNDERSTORY-DESIGN-R008 | Unit | the installed package at an exact pin; the committed generated file. | the pin is exact; no stylesheet path; the check passes. | `tests/design-tokens.test.js` |
| T-011 | UNDERSTORY-DESIGN-R007 | Component | the tab label at large system text. | one line; it shrinks to fit instead of truncating. | `tests/design-ui.test.tsx` |

## Negative and boundary cases

The rows above cover a missing token, an unreadable source and a drifted file. They also cover an unknown stored appearance, denied and errored refusals, and a refusal after an earlier success.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| UNDERSTORY-DESIGN-R001 | UNDERSTORY-DESIGN-R001.1 | UNDERSTORY-DESIGN-R001.1 | n/a: one maintainer run. | UNDERSTORY-DESIGN-R001.1 | n/a: a rerun overwrites the same file. | n/a: one read. | n/a: public source. | UNDERSTORY-DESIGN-R001.2 |
| UNDERSTORY-DESIGN-R001.1 | UNDERSTORY-DESIGN-R001.1 | UNDERSTORY-DESIGN-R001.1 | n/a: one run. | UNDERSTORY-DESIGN-R001.1 | n/a: no write. | n/a: one read. | n/a: public source. | n/a: no write. |
| UNDERSTORY-DESIGN-R001.2 | UNDERSTORY-DESIGN-R001.2 | UNDERSTORY-DESIGN-R001.1 | n/a: read only. | n/a: read only. | n/a: read only. | n/a: one read. | n/a: public source. | UNDERSTORY-DESIGN-R001.2 |
| UNDERSTORY-DESIGN-R002 | n/a: fixed values. | n/a: generated file. | n/a: pure. | n/a: pure. | n/a: pure. | n/a: no wait. | n/a: no access. | UNDERSTORY-DESIGN-R002 |
| UNDERSTORY-DESIGN-R003 | UNDERSTORY-DESIGN-R003 | UNDERSTORY-DESIGN-R003 | n/a: the last pick wins. | UNDERSTORY-DESIGN-R003 | n/a: a pick overwrites. | n/a: no wait. | n/a: own device. | UNDERSTORY-DESIGN-R003 |
| UNDERSTORY-DESIGN-R004 | n/a: fixed states. | n/a: local. | n/a: render only. | n/a: render only. | n/a: render only. | n/a: no wait. | n/a: no access. | n/a: no stored state. |
| UNDERSTORY-DESIGN-R005 | n/a: the door's refusal. | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | n/a: no stored state. |
| UNDERSTORY-DESIGN-R006 | UNDERSTORY-DESIGN-R006 | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: no wait. | n/a: no access. | n/a: no stored state. |
| UNDERSTORY-DESIGN-R007 | UNDERSTORY-DESIGN-R007 | UNDERSTORY-DESIGN-R007 | n/a: build time. | n/a: build time. | n/a: build time. | n/a: no wait. | n/a: no access. | UNDERSTORY-DESIGN-R007 |
| UNDERSTORY-DESIGN-R008 | UNDERSTORY-DESIGN-R008 | UNDERSTORY-DESIGN-R008 | n/a: build time. | n/a: build time. | n/a: build time. | n/a: no wait. | n/a: no access. | UNDERSTORY-DESIGN-R008 |

## Quality and release proof

`npm run typecheck`, `npm run lint`, `npm test` and `npm run tokens -- --check` on the change. The device proof is a screenshot of every route in light and dark, at 1.3 font scale and in landscape.
