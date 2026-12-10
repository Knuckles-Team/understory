# UNDERSTORY-SURFACES — Requirements quality checklist

Fill this before landing. Check an item only when the spec text satisfies it; an unchecked item blocks landing. The author checked this file for this spec.

## Content quality

- [x] No implementation detail leaks into the user stories
- [x] Every story states a user, an outcome and a reason
- [x] Every mandatory section is complete

## Requirement completeness

- [x] No `[NEEDS CLARIFICATION: ...]` marker remains
- [x] Each row is testable and unambiguous
- [x] Each `SC-` criterion is measurable and technology-agnostic
- [x] Acceptance scenarios cover each story
- [x] Edge cases are listed
- [x] Scope is bounded and dependencies are named by row ID
- [x] Assumptions are listed

## Readiness

- [x] Every row has a task line and a bound test or a test-spec entry
- [x] Each story can be delivered and proven on its own

## System design (constitution Article XXXIV)

The app is a client. It serves no path, keeps no server state and splits no data. Each item records how the client side meets it.

- [x] Served paths: n/a, the app serves none; it calls the door at most once per screen refresh
- [x] Server state: n/a, the app runs no server
- [x] Consistency: each screen reloads after its own write, so the person reads their own write
- [x] Timeouts and retries: every door call has a 25 s timeout; retries are manual or one forced refresh after 401
- [x] Idempotency: every effect carries a fresh idempotency key
- [x] Rate limits: n/a, the door rate-limits; the app shows the refusal code
- [x] Circuit breaking: n/a, the door owns it; polling pauses while the app is in the background
- [x] Caches: the endpoint cache refills on the next call after a failure; the token cache is written through
- [x] Data placement: n/a, the app splits no data
