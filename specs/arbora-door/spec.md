# UNDERSTORY-DOOR — The served-operation client and its error state

Owner: understory. Cross-repo IDs: ARBORA-HOST-R001.2.3.
Public provenance: this repository's history; every required detail is below.

## Delivery mapping

Component: Door client
Part: understory.door — Door client

Depends-on: [arbora operation-invoke API](https://github.com/Knuckles-Team/arbora/blob/main/specs/host-composition-boundary/requirements.md)
Code: ../../src/lib/arbora/client.ts ../../src/lib/arbora/ops.ts ../../src/components/ui.tsx

## User Scenarios & Testing

### User Story 1 - Work through the door (Priority: P1)

A signed-in person opens a screen. The app reads and changes data only through arbora's served operations, as that person.

**Acceptance Scenarios**:

1. **Given** a signed-in person, **When** a screen lists tasks, **Then** the app posts `agents.tasks.list` with the person's bearer token.
2. **Given** an expired token on the door, **When** the door answers 401, **Then** the app refreshes once and repeats the call.

### User Story 2 - See why a call failed (Priority: P1)

A person sees the code, the message and the request id of a refusal, and can retry.

**Acceptance Scenarios**:

1. **Given** a refusal with a request id, **When** a screen shows it, **Then** the banner holds both.
2. **Given** an unreachable door, **When** a call fails, **Then** the banner shows `NETWORK_ERROR` with a retry.

### Edge Cases

- The door answers HTML or nothing: `BAD_RESPONSE`.
- The door answers an error status with a success envelope: `HTTP_ERROR`.
- A screen passes a malformed operation ID: `BAD_OP_ID` before any network use.
- A person approves twice: each request carries its own idempotency key, and the door keeps the effect idempotent.

## Requirements

- **FR-001**: The client must post each operation to the door with the person's token and a request id. Rows: `UNDERSTORY-DOOR-R001.1`.
- **FR-002**: The client must turn every non-success answer into a typed error. Rows: `UNDERSTORY-DOOR-R001.2`.
- **FR-003**: The client must bound each call and retry a 401 once. Rows: `UNDERSTORY-DOOR-R001.3`.
- **FR-004**: Every screen must show refusals through one banner. Rows: `UNDERSTORY-DOOR-R002`.
- **FR-005**: Every effect must carry a fresh idempotency key. Rows: `UNDERSTORY-DOOR-R003`.

## Success Criteria

- **SC-001**: No call leaves the device outside `invoke` and the identity provider calls. Rows: `UNDERSTORY-DOOR-R001.1`.
- **SC-002**: A stalled call ends within 25 s. Rows: `UNDERSTORY-DOOR-R001.3`.

## Assumptions

- A-1: arbora mounts the operation-invoke API with the envelope. Status: resolved-by-fact ARBORA-HOST-R001.2.3. Decision: the client follows the contract in `contracts/served-operations.md`.
- A-2: Results have no published client type. Status: decided D-1. Decision: the app reads results tolerantly until arbora publishes the types; see research.md.

## Why a new spec

The repository had no `specs/` tree. The overstory `OVERSTORY-API` spec owns the browser client, which runs through a server host. No spec owns a phone client that calls the door directly with a bearer token.

## Scope and interfaces

Owned: `invoke`, the typed operation wrappers, `ArboraError` and `ErrorBanner`. Consumed: arbora's operation-invoke API. Non-goals: any data access outside the door.

## Traceability

| Label | Rows | Design section | Test ID | Evidence |
|---|---|---|---|---|
| FR-001 | `UNDERSTORY-DOOR-R001.1` | plan.md Production caller chain. | T-001 | |
| FR-002 | `UNDERSTORY-DOOR-R001.2` | contracts/served-operations.md. | T-002 | |
| FR-003 | `UNDERSTORY-DOOR-R001.3` | plan.md Phase 1. | T-003 | |
| FR-004 | `UNDERSTORY-DOOR-R002` | plan.md Phase 1. | T-004 | |
| FR-005 | `UNDERSTORY-DOOR-R003` | plan.md Phase 1. | T-005 | |
