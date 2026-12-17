# Running agents seam

Provider: arbora ARBORA-CAPACITY-R755
Provider: arbora ARBORA-CAPACITY-R756
Consumer: understory UNDERSTORY-SURFACES-R012

## Wire shape

The running-agents read (`ARBORA-CAPACITY-R755`) answers every running or queued agent with its run, class, endpoint, state, stage, budget draw and available controls. The controls are the served pause, resume, stop and prioritise operations (`ARBORA-CAPACITY-R756`). The app posts each through the door's operation client with a fresh `Idempotency-Key`; it composes no view from private state.

## Refusal codes

A refusal is the door's error envelope and shows in the error banner with its code; the control refusals are `NOT_FOUND`, `FORBIDDEN` and `CONFLICT` of `ARBORA-CAPACITY-R756`.

## Authoritative types

The answer type and the control operations are arbora's; the app's types are the list and control functions of `src/lib/arbora/ops.ts`.

## Test vectors

`tests/running-agents.test.tsx::lists every running agent and each control calls its operation` (planned) proves the screen; arbora proves the served read and controls in its suites.
