# UNDERSTORY-DESIGN — The shared design language on the phone

Owner: understory. Cross-repo IDs: OVERSTORY-DESIGN-R002, OVERSTORY-DESIGN-R006, OVERSTORY-DESIGN-R013, OVERSTORY-DESIGN-R015.3.
Public provenance: this repository's history; every required detail is below.

## Delivery mapping

Component: Design language
Part: understory.design — Tokens, theme and primitives

Depends-on: [overstory design tokens](https://github.com/Knuckles-Team/overstory/blob/main/specs/browser-design-system/requirements.md)
Code: ../../scripts/tokens.js ../../src/theme ../../src/components/ui.tsx ../../src/app ../../app.json

## User Scenarios & Testing

### User Story 1 - One look across the browser and the phone (Priority: P1)

A person uses the browser app and the phone app. Both show the same colours, type scale, spacing, radii and states. The person does not relearn what a button, a card or a refusal looks like.

**Acceptance Scenarios**:

1. **Given** the published token package, **When** the generator runs, **Then** the phone theme holds the same colour roles and scales.
2. **Given** a changed package payload, **When** the check runs, **Then** it fails with `TOKENS_DRIFT` until the generated file is regenerated.

### User Story 2 - Readable in every setting (Priority: P1)

A person reads the app in daylight or at night, upright or sideways, and with large system text.

**Acceptance Scenarios**:

1. **Given** the phone in light mode, **When** the app opens with appearance System, **Then** it uses the light theme.
2. **Given** the person picks Dark in Settings, **When** the app restarts, **Then** it keeps the dark theme.
3. **Given** text in either theme, **When** its contrast is measured, **Then** it is at least 4.5:1. Each control boundary is at least 3:1.

### User Story 3 - Honest states in words (Priority: P1)

A person tells loading, empty, stale, denied, error, succeeded and pending apart by their words. A refused read never looks like an empty list.

**Acceptance Scenarios**:

1. **Given** a refused list read, **When** the screen renders, **Then** the refusal replaces the empty state. It shows its state word, code, message, request id and HTTP status.
2. **Given** a refusal with HTTP 403 or a scope code, **When** it renders, **Then** it reads Denied.; any other refusal reads Error.

### Edge Cases

- The package payload lacks a required token: the generator refuses with `TOKENS_MISSING` and writes nothing.
- A token uses a colour form the generator does not convert: it refuses with `TOKENS_UNSUPPORTED`.
- The installed package cannot be read: the generator refuses with `TOKENS_SOURCE_UNREADABLE`.
- A list read fails after an earlier success: the last list stays, marked Stale., under the refusal.
- Stored appearance is unreadable or unknown: the app follows the system.

## Requirements

- **FR-001**: The theme must be generated from the published token package and checked against it. Rows: `UNDERSTORY-DESIGN-R001`, `UNDERSTORY-DESIGN-R001.1`, `UNDERSTORY-DESIGN-R001.2`.
- **FR-002**: Both themes must meet the contrast targets. Rows: `UNDERSTORY-DESIGN-R002`.
- **FR-003**: Appearance must follow the system unless the person picks one. Rows: `UNDERSTORY-DESIGN-R003`.
- **FR-004**: Screens must be built from one set of primitives with seven worded states. Rows: `UNDERSTORY-DESIGN-R004`, `UNDERSTORY-DESIGN-R005`.
- **FR-005**: No screen may hold its own colour, and the tab bar must use line icons with labels. Rows: `UNDERSTORY-DESIGN-R006`.
- **FR-006**: The typeface must ship inside the app, and the app must follow rotation and the system text size. Rows: `UNDERSTORY-DESIGN-R007`.
- **FR-007**: The app must consume the published token package. Rows: `UNDERSTORY-DESIGN-R008`.

## Success Criteria

- **SC-001**: The generated theme equals the output of the generator on the installed token package. Rows: `UNDERSTORY-DESIGN-R001.2`.
- **SC-002**: 100% of the measured text pairs reach 4.5:1 and 100% of the measured boundary pairs reach 3:1 in both themes. Rows: `UNDERSTORY-DESIGN-R002`.
- **SC-003**: No file under `src/` outside `src/theme/` holds a colour literal. Rows: `UNDERSTORY-DESIGN-R006`.

## Assumptions

- A-1: overstory publishes no machine-readable token package. Status: resolved-by-fact OVERSTORY-DESIGN-R015.3. Decision: the package publishes the tokens; UNDERSTORY-DESIGN-R008 consumes the installed payload.
- A-2: The browser app bundles one open-licence typeface in four weights. Status: resolved-by-fact OVERSTORY-DESIGN-R008. Decision: the app embeds the same four weights at build time.

## Why a new spec

UNDERSTORY-SURFACES owns what each screen does. No spec owned how the screens look or where the values come from. No spec kept them equal to the browser app's values. The tokens, the generator, the theme and the primitives form one capability with its own failure modes.

## Scope and interfaces

Owned: `scripts/tokens.js`, `src/theme/`, `src/components/ui.tsx` and the look of every route. Consumed: the `@knuckles-team/arbora-design-tokens` package payload. Non-goals: the 3D city scene, wallpaper effects and the browser app's glass blur, which a phone surface does not need.

## Traceability

| Label | Rows | Design section | Test ID | Evidence |
|---|---|---|---|---|
| FR-001 | `UNDERSTORY-DESIGN-R001`, `UNDERSTORY-DESIGN-R001.1`, `UNDERSTORY-DESIGN-R001.2` | plan.md Phase 1. | T-001 to T-003. | |
| FR-002 | `UNDERSTORY-DESIGN-R002` | plan.md Phase 1. | T-004 | |
| FR-003 | `UNDERSTORY-DESIGN-R003` | plan.md Phase 1. | T-005 | |
| FR-004 | `UNDERSTORY-DESIGN-R004`, `UNDERSTORY-DESIGN-R005` | plan.md Production caller chain. | T-006, T-007 | |
| FR-005 | `UNDERSTORY-DESIGN-R006` | plan.md Project Structure. | T-008 | |
| FR-006 | `UNDERSTORY-DESIGN-R007` | plan.md Phase 1. | T-009, T-011 | |
| FR-007 | `UNDERSTORY-DESIGN-R008` | plan.md Cross-repo seams. | T-010 | |
