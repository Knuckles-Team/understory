# UNDERSTORY-DOOR — Research

## Grounding

- Entry point: `src/lib/arbora/client.ts:84` is the one network path to the door.
- Caller: `src/lib/arbora/ops.ts:120` and the other wrappers call `invoke`.
- Caller: `src/components/ui.tsx:49` renders every refusal.
- Data store: none; `src/lib/arbora/client.ts:51` keeps the last registry digest in memory.
- Contract: `contracts/served-operations.md:1`.
- Existing row: UNDERSTORY-ACCESS-R003.1 supplies the token.
- Cross-repo row: ARBORA-HOST-R001.2.3 mounts the operation-invoke API.

## Assumptions

- A-1: arbora mounts the operation-invoke API with the envelope. Status: resolved-by-fact ARBORA-HOST-R001.2.3. Decision: follow `contracts/served-operations.md`.
- A-2: Results have no published client type. Status: decided D-1. Decision: read results tolerantly and keep the raw value visible until arbora publishes the types.

## Gap sweep

- crud: n/a: the client stores no records
- consumers: UNDERSTORY-DOOR-R001.1
- config: n/a: the door URL is build-time configuration owned by the access spec
- docs: UNDERSTORY-DOOR-R001.1
- observability: UNDERSTORY-DOOR-R001.2
- security-privacy: UNDERSTORY-DOOR-R001.1
- performance: UNDERSTORY-DOOR-R001.3
- deploy: n/a: the client ships inside the app build
- non-goals: n/a: no data path other than the door is in scope

## Contradictions

- same-repo: none found against the rows of this repository
- cross-repo-index: none found against ARBORA-HOST-R001.2.3
- constitution: none found
- ecosystem-boundaries: none found; the client is a consumer of served operations

## Alternatives

- Reach the engine or a connector directly. Rejected: the boundaries route every client through arbora.
- Retry every failed call automatically. Rejected: an effect retry without the person can repeat an effect; the person retries from the banner.

## Decisions

- D-1: The app reads results tolerantly until arbora publishes typed results. The lane report requests them as an arbora row.

## Review

- Author: the understory lane agent
- Reviewer: an independent review agent, 2026-12-10
- R-1 The envelope row missed the `UNKNOWN_REFUSAL` code and the retry flag rule. Closed by: UNDERSTORY-DOOR-R001.2
- R-2 The 401 retry needs a new token; the row did not say so. Closed by: UNDERSTORY-DOOR-R001.3
