# Approvals seam

Provider: arbora ARBORA-OPS-R918.3, ARBORA-OPS-R918.12.4
Consumer: understory UNDERSTORY-SURFACES-R011, UNDERSTORY-SURFACES-R011.1

`approvals.list` and `approvals.get` are served under ARBORA-OPS-R918.1.

## Wire shape

`approvals.list` params: `approver_role` (optional, 1 to 128 characters), `cursor` (optional), `limit` (1 to 100, default 50). Result: `items` (approval records) and `next_cursor`. An item holds `asked_by`, `why_asked` and `call`: `{kind, target, name, arguments, always_open, payment, note}`. A refused own approval names the page that confirms it in `details.console_url`.

`approvals.decide` params: `approval_id` (1 to 256 characters), `decision` (`approved` or `denied`), `plan_digest` (1 to 128 characters, the digest the person saw) and `reason` (1 to 500 characters). Result: `item` and `changed`. The request carries an `Idempotency-Key`.

Both go through the operation envelope in `../../arbora-door/contracts/served-operations.md`.

## Refusal codes

- The door's codes pass through, for example `FORBIDDEN` without the `approvals:decide` scope and `INVALID_ARGUMENT` for a stale digest.
- `REASON_MISSING`: the app refuses an empty reason before any call.

## Authoritative types

- Provider: `ApprovalsListParams`, `ApprovalsDecideParams` and `ApprovalsDecideResult` in `arbora/api/ops/approvals.py` of the arbora repository.
- Consumer: `src/lib/arbora/ops.ts` (planned wrappers).

## Test vectors

- `tests/approvals.test.tsx` (planned case for UNDERSTORY-SURFACES-R011)
