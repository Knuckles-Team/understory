# UNDERSTORY-DOOR — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | UNDERSTORY-DOOR-R001.1 | Unit | a fake `fetch` and a fixed token. | the URL, method, body and headers. | `tests/client.test.ts` |
| T-002 | UNDERSTORY-DOOR-R001.2 | Unit | refusal, non-JSON and mismatched answers. | typed `ArboraError` values and the digest. | `tests/client.test.ts` |
| T-003 | UNDERSTORY-DOOR-R001.3 | Unit | a stalled call with the fake clock, a failed connection, a 401. | `NETWORK_ERROR` after 25 s; one retry with a forced refresh. | `tests/client.test.ts` |
| T-004 | UNDERSTORY-DOOR-R002 | Component | an `ArboraError` with a request id. | code, message, request id, HTTP status and retry. | `tests/error-banner.test.tsx` |
| T-005 | UNDERSTORY-DOOR-R003 | Unit | two approvals, a revoke and a cancel. | a distinct key on each effect. | `tests/ops.test.ts` |

## Negative and boundary cases

The rows above cover a malformed operation ID, a missing session, a refusal envelope and a non-JSON body. They also cover an error status with a success envelope, a stalled call and a failed connection.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| UNDERSTORY-DOOR-R001.1 | UNDERSTORY-DOOR-R001.1 | UNDERSTORY-DOOR-R001.3 | n/a: each call is independent. | UNDERSTORY-DOOR-R001.2 | UNDERSTORY-DOOR-R003 | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R001.1 | UNDERSTORY-DOOR-R001.2 |
| UNDERSTORY-DOOR-R001.2 | UNDERSTORY-DOOR-R001.2 | UNDERSTORY-DOOR-R001.3 | n/a: the digest is last-writer-wins and display only. | UNDERSTORY-DOOR-R001.2 | UNDERSTORY-DOOR-R002 | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R001.2 | UNDERSTORY-DOOR-R001.2 |
| UNDERSTORY-DOOR-R001.3 | n/a: no input of its own. | UNDERSTORY-DOOR-R001.3 | n/a: the token refresh is single-flight in the access spec. | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R001.3 | n/a: no stored state. |
| UNDERSTORY-DOOR-R002 | UNDERSTORY-DOOR-R002 | n/a: render only. | n/a: render only. | n/a: render only. | UNDERSTORY-DOOR-R002 | n/a: render only. | n/a: render only. | n/a: no stored state. |
| UNDERSTORY-DOOR-R003 | n/a: ids come from the screen. | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R003 | UNDERSTORY-DOOR-R001.2 | UNDERSTORY-DOOR-R003 | UNDERSTORY-DOOR-R001.3 | UNDERSTORY-DOOR-R001.2 | n/a: no stored state. |

## Quality and release proof

`npm run typecheck`, `npm run lint` and `npm test` on the change. The served proof is the quickstart connection test on a device.
