# UNDERSTORY-DESIGN — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | UNDERSTORY-DESIGN-R001 | Unit | RETIRED: superseded by T-010. | n/a: no generator. | n/a: see UNDERSTORY-DESIGN-R008. |
| T-002 | UNDERSTORY-DESIGN-R001.1 | Unit | RETIRED: superseded by T-010. | n/a: no generator. | n/a: see UNDERSTORY-DESIGN-R008. |
| T-003 | UNDERSTORY-DESIGN-R001.2 | Unit | RETIRED: superseded by T-010. | n/a: no drift check. | n/a: see UNDERSTORY-DESIGN-R008. |
| T-004 | UNDERSTORY-DESIGN-R002 | Unit | the light and dark themes. | every listed pair at or above its target. | `tests/design-theme.test.tsx` |
| T-005 | UNDERSTORY-DESIGN-R003 | Component | a light system scheme; a stored pick. | light under System; the pick kept and applied. | `tests/design-theme.test.tsx` |
| T-006 | UNDERSTORY-DESIGN-R004 | Component | each of the seven states. | seven distinct words; the alert role on two. | `tests/design-ui.test.tsx` |
| T-007 | UNDERSTORY-DESIGN-R005 | Screen | a refused first read; a later refusal; a 403 scope refusal. | no empty state; Error. or Denied. with code and request id. | `tests/runs.test.tsx`, `tests/design-ui.test.tsx` |
| T-008 | UNDERSTORY-DESIGN-R006 | Source scan | every file under `src/`. | no colour literal outside `src/theme/`. | `tests/design-tokens.test.js` |
| T-009 | UNDERSTORY-DESIGN-R007 | Config | `app.json`. | the font plugin with four weights and the icon font; default orientation; automatic appearance. | `tests/design-tokens.test.js` |
| T-010 | UNDERSTORY-DESIGN-R008 | Unit | the published package. | the theme reads it: role values per scheme and converted scales. | `tests/design-theme.test.tsx` |
| T-011 | UNDERSTORY-DESIGN-R007 | Component | the tab label at large system text. | one line; it shrinks to fit instead of truncating. | `tests/design-ui.test.tsx` |
| T-012 | UNDERSTORY-DESIGN-R009 | Source scan | every file under `src/app/` and `src/components/`. | no raw padding, margin or gap value. | `tests/design-tokens.test.js` |
| T-013 | UNDERSTORY-DESIGN-R010 | Component | the window at 360x800, 1024x768 and 2560x1440. | the phone fills; the two wide sizes centre a column of 640. | `tests/design-layout.test.tsx` |
| T-014 | UNDERSTORY-DESIGN-R011 | Unit | `app.json` and the six PNG headers. | the sizes 1024 and 48; the sources exist; the adaptive colour is the light tile. | `tests/app-icon.test.js` |
| T-015 | UNDERSTORY-DESIGN-R012 | Config | `mkdocs.yml`, `docs/index.md` and the Pages workflow. | the inherit line, the project key and the shared-theme input. | `tests/app-icon.test.js` |

## Negative and boundary cases

The rows above cover an unknown stored appearance, denied and errored refusals, and a refusal after an earlier success. The change deletes the generator's negative cases with it: a missing token, an unreadable source, a drifted file. See research.md D-5.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| UNDERSTORY-DESIGN-R001 | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. |
| UNDERSTORY-DESIGN-R001.1 | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. |
| UNDERSTORY-DESIGN-R001.2 | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. | n/a: superseded by UNDERSTORY-DESIGN-R008. |
| UNDERSTORY-DESIGN-R002 | n/a: fixed values. | n/a: generated file. | n/a: pure. | n/a: pure. | n/a: pure. | n/a: no wait. | n/a: no access. | UNDERSTORY-DESIGN-R002 |
| UNDERSTORY-DESIGN-R003 | UNDERSTORY-DESIGN-R003 | UNDERSTORY-DESIGN-R003 | n/a: the last pick wins. | UNDERSTORY-DESIGN-R003 | n/a: a pick overwrites. | n/a: no wait. | n/a: own device. | UNDERSTORY-DESIGN-R003 |
| UNDERSTORY-DESIGN-R004 | n/a: fixed states. | n/a: local. | n/a: render only. | n/a: render only. | n/a: render only. | n/a: no wait. | n/a: no access. | n/a: no stored state. |
| UNDERSTORY-DESIGN-R005 | n/a: the door's refusal. | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | UNDERSTORY-DESIGN-R005 | n/a: no stored state. |
| UNDERSTORY-DESIGN-R006 | UNDERSTORY-DESIGN-R006 | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: no wait. | n/a: no access. | n/a: no stored state. |
| UNDERSTORY-DESIGN-R007 | UNDERSTORY-DESIGN-R007 | UNDERSTORY-DESIGN-R007 | n/a: build time. | n/a: build time. | n/a: build time. | n/a: no wait. | n/a: no access. | UNDERSTORY-DESIGN-R007 |
| UNDERSTORY-DESIGN-R008 | UNDERSTORY-DESIGN-R008 | UNDERSTORY-DESIGN-R008 | n/a: build time. | n/a: build time. | n/a: build time. | n/a: no wait. | n/a: no access. | UNDERSTORY-DESIGN-R008 |
| UNDERSTORY-DESIGN-R009 | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: source scan. | n/a: no wait. | n/a: no access. | n/a: no stored state. |
| UNDERSTORY-DESIGN-R010 | n/a: fixed scales. | UNDERSTORY-DESIGN-R010 | n/a: render only. | n/a: render only. | n/a: render only. | n/a: no wait. | n/a: no access. | n/a: no stored state. |
| UNDERSTORY-DESIGN-R011 | n/a: fixed files. | n/a: files in the repository. | n/a: build time. | n/a: build time. | n/a: a rerun rewrites the same files. | n/a: no wait. | n/a: public files. | n/a: files only. |
| UNDERSTORY-DESIGN-R012 | n/a: fixed files. | n/a: files in the repository. | n/a: build time. | n/a: build time. | n/a: a rerun rewrites the same files. | n/a: no wait. | n/a: public files. | n/a: files only. |

## Quality and release proof

`npm run typecheck`, `npm run lint` and `npm test` on the change. The device proof is a screenshot of every route in light and dark, at 1.3 font scale and in landscape.
