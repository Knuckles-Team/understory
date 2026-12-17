# UNDERSTORY-SURFACES — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | UNDERSTORY-SURFACES-R001 | Route | the router with stub screens. | five tab labels; three stacked pathnames. | `tests/session-gate.test.tsx` |
| T-002 | UNDERSTORY-SURFACES-R002 | Screen | mocked task wrappers, fake clock. | the list, a second read at 15 s, the opened task, the banner. | `tests/runs.test.tsx` |
| T-003 | UNDERSTORY-SURFACES-R003 | Screen | running then completed task, fake clock. | output shown; no read after terminal; cancel after confirmation. | `tests/task-detail.test.tsx` |
| T-004 | UNDERSTORY-SURFACES-R004 | Screen | a pending and an own elevation. | the digest in the dialog and the call; revoke after confirmation. | `tests/approvals.test.tsx` |
| T-005 | UNDERSTORY-SURFACES-R005 | Screen | empty, out-of-range and valid forms. | reasons without calls; the receipt digest. | `tests/elevation.test.tsx` |
| T-006 | UNDERSTORY-SURFACES-R006 | Screen | a sent message, fake clock; a stored thread. | the reply after 4 s; the thread cleared after confirmation. | `tests/chat.test.tsx` |
| T-007 | UNDERSTORY-SURFACES-R007 | Screen | a status change; a refused read. | a feed item and a notification; the banner and no baseline. | `tests/activity.test.tsx` |
| T-008 | UNDERSTORY-SURFACES-R008 | Screen | a saved city URL. | the web view loads it. | `tests/city.test.tsx` |
| T-009 | UNDERSTORY-SURFACES-R009 | Screen | a session and a reachable door. | identity, digest, override and confirmed sign-out. | `tests/settings.test.tsx` |
| T-010 | UNDERSTORY-SURFACES-R010 | Screen | a URL on another origin. | `SURFACE_ORIGIN_REFUSED`, no web view. | planned in `tests/city.test.tsx` |
| T-011 | UNDERSTORY-SURFACES-R011 | Screen | a pending approval item and a reason. | `approvals.decide` with the shown digest and a key. | planned in `tests/approvals.test.tsx` |
| T-012 | UNDERSTORY-SURFACES-R012 | Screen | a fake door answering the running-agents read; a selected agent. | one row per running or queued agent; each control posts its operation with a fresh key; a stop waits for confirmation. | planned in `tests/running-agents.test.tsx` |

## Negative and boundary cases

The rows above cover a refused list, a refused Activity read and an invalid elevation form. They also cover an unconfirmed cancel, approval and sign-out, and a run without a task id.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| UNDERSTORY-SURFACES-R001 | n/a: no input. | n/a: routes are local. | n/a: render only. | n/a: render only. | n/a: render only. | n/a: no wait. | n/a: the session gate owns it. | n/a: no stored state. |
| UNDERSTORY-SURFACES-R002 | n/a: the prompt is free text. | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R003 | n/a: the id comes from the route. | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R004 | n/a: the digest comes from the door. | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | n/a: one submit at a time. | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R006 | n/a: the prompt is free text. | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 |
| UNDERSTORY-SURFACES-R007 | n/a: no input. | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 |
| UNDERSTORY-SURFACES-R008 | UNDERSTORY-SURFACES-R010 | n/a: local storage. | n/a: one save at a time. | n/a: one write. | n/a: a save overwrites. | n/a: no wait. | UNDERSTORY-SURFACES-R010 | UNDERSTORY-SURFACES-R008 |
| UNDERSTORY-SURFACES-R009 | n/a: the override is free text. | UNDERSTORY-SURFACES-R009 | n/a: one test at a time. | UNDERSTORY-SURFACES-R009 | UNDERSTORY-SURFACES-R009 | UNDERSTORY-SURFACES-R009 | UNDERSTORY-SURFACES-R009 | n/a: same storage key. |
| UNDERSTORY-SURFACES-R010 | UNDERSTORY-SURFACES-R010 | n/a: compares two strings. | n/a: one save at a time. | n/a: no effect. | n/a: no effect. | n/a: no wait. | UNDERSTORY-SURFACES-R010 | UNDERSTORY-SURFACES-R010 |
| UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R012 | n/a: the controls take the selected agent and no typed input. | UNDERSTORY-SURFACES-R012 | n/a: one call at a time per control. | UNDERSTORY-SURFACES-R012 | UNDERSTORY-SURFACES-R012 | n/a: the read is bounded by the registry size. | n/a: the door's credential gates every call; the app decides nothing. | n/a: no stored state; the answer type is arbora's and pinned per release. |

## Quality and release proof

`npm run typecheck`, `npm run lint` and `npm test` on the change. The served proof is the quickstart Runs check on a device after the arbora fix is deployed.
