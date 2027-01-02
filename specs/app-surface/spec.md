# UNDERSTORY-SURFACES — Navigation and screens

Owner: understory. Cross-repo IDs: ARBORA-OPS-R909, ARBORA-OPS-R918.1, ARBORA-OPS-R918.3, ARBORA-FLEET-R160.1, ARBORA-FLEET-R160.2, ARBORA-FLEET-R160.3, CITY-PACKAGE-R015, CITY-PLANET-R019.6, CITY-PLANET-R020.9.
Owner: understory. Cross-repo IDs: ARBORA-OPS-R909, ARBORA-OPS-R918.1, ARBORA-OPS-R918.3, IDE-PACKAGE-R001.4, IDE-EDITOR-R005.2, IDE-EDITOR-R006.1, ARBORA-OPS-R946.1.
Public provenance: this repository's history; every required detail is below.

## Delivery mapping

Component: Screens
Part: understory.surfaces — Screens

Depends-on: [arbora approvals operations](https://github.com/Knuckles-Team/arbora/blob/main/specs/hosted-api-operations/requirements.md)
Code: ../../src/app ../../src/lib/arbora/ops.ts ../../src/lib/notify.ts ../../src/lib/settings.ts

## User Scenarios & Testing

### User Story 1 - Watch and start runs (Priority: P1)

A person checks their agent tasks from the phone. The person starts a run from a prompt and cancels a run that went wrong.

**Acceptance Scenarios**:

1. **Given** owned tasks, **When** the Runs tab opens, **Then** it lists them and refreshes every 15 s.
2. **Given** a prompt, **When** the person sends it, **Then** the app starts a run and opens its task.
3. **Given** a running task, **When** the person confirms cancel, **Then** the app cancels it once.

### User Story 2 - Decide elevations (Priority: P1)

An approver sees each elevation request with its scopes, span, justification and digest, and approves exactly what was shown.

**Acceptance Scenarios**:

1. **Given** a pending request, **When** the approver confirms, **Then** the app sends the digest the confirmation showed.
2. **Given** an own pending request, **When** the person confirms revoke, **Then** the app revokes it.

### User Story 3 - Ask and follow (Priority: P2)

A person chats with the ecosystem and follows task and elevation changes while the app runs.

**Acceptance Scenarios**:

1. **Given** a sent message, **When** the task settles, **Then** the reply replaces the placeholder.
2. **Given** a running task, **When** it finishes, **Then** Activity adds an item and posts a local notification.

### User Story 4 - Open hosted surfaces and settings (Priority: P3)

A person opens the city, decision evidence and markets pages, checks the connection and signs out.

**Acceptance Scenarios**:

1. **Given** a saved city URL, **When** the City tab opens, **Then** the web view loads it.
2. **Given** a reachable door, **When** the person tests the connection, **Then** the registry digest shows.

### User Story 5 - Visit a shared planet (Priority: P3)

A person plays in the browser, picks up the phone and opens the same planet at the same place.

**Acceptance Scenarios**:

1. **Given** the app and a session, **When** the person presses the button, **Then** the app shows the same place.
2. **Given** no session, **When** the link opens the app, **Then** the person signs in and then sees the planet.
3. **Given** no app, **When** the person presses the button, **Then** a public page explains how to install it.
4. **Given** a dug pit, **When** the planet opens on the phone, **Then** the pit is there.
### User Story 5 - Edit and review code on the phone (Priority: P2)

A person edits a file, goes offline, reconnects and merges. The person reviews an agent's draft changeset from a notification.


1. **Given** the Code tab, **When** it opens, **Then** the bundled editor loads and the page holds no token.
2. **Given** queued offline edits, **When** the device reconnects, **Then** disjoint hunks merge and an overlap opens the conflict sheet.
3. **Given** a review notification, **When** the person taps it, **Then** the named hunk opens in the review view.

### Edge Cases

- A link holds a token or an unknown parameter: the app refuses it whole and logs nothing of it.
- The owner resets the world while a phone looks at it: the app reads the planet again.
- The phone is too weak: the screen says so before it reads planet data.

- The door refuses a graph-backed read: the screen shows the code and request id; Activity records no baseline.
- A run returns no task id: chat shows the raw reply.
- An elevation span above 1440 minutes: the form refuses it without a call.
- The app moves to the background: polling stops until it returns.

## Requirements

- **FR-001**: The app must open on the chat and offer five tabs. Rows: `UNDERSTORY-SURFACES-R001`.
- **FR-002**: Runs and task detail must list, start, follow and cancel owned tasks. Rows: `UNDERSTORY-SURFACES-R002`, `UNDERSTORY-SURFACES-R003`.
- **FR-003**: Approvals must decide elevations against the digest shown. Rows: `UNDERSTORY-SURFACES-R004`, `UNDERSTORY-SURFACES-R005`.
- **FR-004**: Chat and Activity must reflect served state only. Rows: `UNDERSTORY-SURFACES-R006`, `UNDERSTORY-SURFACES-R006.1`, `UNDERSTORY-SURFACES-R007`.
- **FR-005**: Hosted surfaces and settings must work through the door. Rows: `UNDERSTORY-SURFACES-R008`, `UNDERSTORY-SURFACES-R009`, `UNDERSTORY-SURFACES-R010`. The city is part of the app. Rows: `UNDERSTORY-SURFACES-R008.1`, `UNDERSTORY-SURFACES-R008.2`, `UNDERSTORY-SURFACES-R008.3`.
- **FR-006**: Approvals must also decide pending approval items and show what runs. Rows: `UNDERSTORY-SURFACES-R011`, `UNDERSTORY-SURFACES-R011.1`. The pictures of the README come from the real app. Rows: `UNDERSTORY-SURFACES-R044`.
- **FR-007**: The app must open a shared planet from a link after its own sign-in. It must draw the planet read only from served data. Rows: `UNDERSTORY-SURFACES-R030.1`, `UNDERSTORY-SURFACES-R030.2`, `UNDERSTORY-SURFACES-R030.3`, `UNDERSTORY-SURFACES-R030.4`, `UNDERSTORY-SURFACES-R030.5`, `UNDERSTORY-SURFACES-R030.6`, `UNDERSTORY-SURFACES-R030.7`.
- **FR-008**: The Code tab must host the bundled editor and keep credentials out of the web view. It must work offline and meet the store rules. Rows: `UNDERSTORY-SURFACES-R020`, `UNDERSTORY-SURFACES-R020.1` to `UNDERSTORY-SURFACES-R020.10`.
- **FR-009**: The phone app shows and manages connectors, records use and shows storage room. Rows: `UNDERSTORY-SURFACES-R079`.

## Success Criteria

- **SC-001**: An approval sends the same digest the confirmation showed in 100% of tested cases. Rows: `UNDERSTORY-SURFACES-R004`.
- **SC-002**: A refused Activity read leaves the stored baseline unchanged. Rows: `UNDERSTORY-SURFACES-R007`.
- **SC-003**: A surface URL off the door's origin never loads. Rows: `UNDERSTORY-SURFACES-R010`.
- **SC-004**: On a phone with 6 GB the first ground shows within 6 s. The p95 frame time is at most 33.3 ms. Rows: `UNDERSTORY-SURFACES-R030.8`.
- **SC-005**: No link with a token or an unknown parameter opens anything. Rows: `UNDERSTORY-SURFACES-R030.1`.
- **SC-006**: The web view of the Code tab never holds a token and loads only bundled files. Rows: `UNDERSTORY-SURFACES-R020.1`, `UNDERSTORY-SURFACES-R020.2`, `UNDERSTORY-SURFACES-R020.8`.

## Assumptions

- A-1: Graph-backed operations work on the deployment. Status: decided D-1. Decision: the arbora defect that refuses them is an external blocker; see research.md.
- A-2: Push delivery needs a served subscription. Status: decided D-2. Decision: local notifications only until arbora serves one.

## External blockers

On the reference deployment, every graph-backed operation (`agents.tasks.list` and the reads behind Runs, Approvals and Activity) answers HTTP 500 `INTERNAL`. The cause is an arbora event-loop defect in the operation path. The arbora lane owns the fix. The app does not work around it: each screen shows the refusal with its request id. On-device verification of `UNDERSTORY-SURFACES-R002`, `UNDERSTORY-SURFACES-R004`, `UNDERSTORY-SURFACES-R006` and `UNDERSTORY-SURFACES-R007` waits for an arbora release with the fix.

## Why a new spec

The repository had no `specs/` tree. The overstory `OVERSTORY-APPS` spec owns the browser routes and the tuig specs own terminal views. No spec owns phone screens.

## Scope and interfaces

Owned: the routes, the screens, the planet view and the local notifications. Consumed: arbora's task, run, elevation, approval and planet read operations. The app also links the ground kernel of the city release. Non-goals: digging and building on the phone. Further non-goals: push delivery, an activity stream and typed results, each requested as an arbora row.
Owned: the routes, the screens, the local notifications, the Code tab host and its native shell capabilities. Consumed: arbora's task, run, elevation, approval and workspace operations, and the bundled editor package. Non-goals: push delivery, an activity stream and typed results, each requested as an arbora row; see research.md.

## Traceability

| Label | Rows | Design section | Test ID | Evidence |
|---|---|---|---|---|
| FR-001 | `UNDERSTORY-SURFACES-R001` | plan.md Project Structure. | T-001 | |
| FR-002 | `UNDERSTORY-SURFACES-R002`, `UNDERSTORY-SURFACES-R003` | plan.md Production caller chain. | T-002, T-003 | |
| FR-003 | `UNDERSTORY-SURFACES-R004`, `UNDERSTORY-SURFACES-R005` | plan.md Phase 1. | T-004, T-005 | |
| FR-004 | `UNDERSTORY-SURFACES-R006`, `UNDERSTORY-SURFACES-R007` | plan.md Phase 1. | T-006, T-007 | |
| FR-005 | `UNDERSTORY-SURFACES-R008` to `UNDERSTORY-SURFACES-R010` | plan.md Phase 1. | T-008 to T-010. | |
| FR-006 | `UNDERSTORY-SURFACES-R011` | contracts/approvals.md. | T-011 | |
| FR-007 | `UNDERSTORY-SURFACES-R030.1` to `UNDERSTORY-SURFACES-R030.7` | plan.md Shared planet; contracts/city-planet.md. | T-030 to T-036 | |
| FR-007 | `UNDERSTORY-SURFACES-R020` to `UNDERSTORY-SURFACES-R020.10` | contracts/ide-embed.md. | Row test entries in test-spec.md. | |
| FR-009 | `UNDERSTORY-SURFACES-R079` | [plan.md](plan.md) | T-080 | [test-spec.md](test-spec.md) |
