# UNDERSTORY-DESIGN — The shared design language on the phone

Owner: understory. Cross-repo IDs: OVERSTORY-DESIGN-R002, OVERSTORY-DESIGN-R006, OVERSTORY-DESIGN-R013.
Public provenance: this repository's history; every required detail is below.

## Delivery mapping

Component: Design language
Part: understory.design — Tokens, theme and primitives

Depends-on: [overstory design tokens](https://github.com/Knuckles-Team/overstory/blob/main/specs/browser-design-system/requirements.md)
Code: ../../src/theme ../../src/components/ui.tsx ../../src/app ../../app.json

## User Scenarios & Testing

### User Story 1 - One look across the browser and the phone (Priority: P1)

A person uses the browser app and the phone app. Both show the same colours, type scale, spacing, radii and states. The person does not relearn what a button, a card or a refusal looks like.

**Acceptance Scenarios**:

1. **Given** overstory's stylesheet, **When** the generator runs, **Then** the phone theme holds the same colour roles and scales.
2. **Given** a changed stylesheet, **When** the check runs, **Then** it fails with `TOKENS_DRIFT` until the generated file is regenerated.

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

### User Story 4 - The layout fits the window (Priority: P2)

A person opens the app on a phone, a 4:3 tablet or a wide screen. The content stays readable on each.

**Acceptance Scenarios**:

1. **Given** a 360-wide phone, **When** a screen renders, **Then** the content fills the window.
2. **Given** a 4:3 tablet or a 2560-wide screen, **When** a screen renders, **Then** the content is a centred column. Its width never exceeds 40rem.
3. **Given** any window size, **When** a screen renders, **Then** its spacing reads the theme's space scale.

### Edge Cases

- The stylesheet lacks a required token: the generator refuses with `TOKENS_MISSING` and writes nothing.
- The stylesheet uses a colour form the generator does not convert: it refuses with `TOKENS_UNSUPPORTED`.
- The source cannot be read: the generator refuses with `TOKENS_SOURCE_UNREADABLE`.
- A list read fails after an earlier success: the last list stays, marked Stale., under the refusal.
- Stored appearance is unreadable or unknown: the app follows the system.
- The window is wider than 40rem: the content column keeps 40rem and centres.

## Requirements

- **FR-001**: Superseded by FR-007: the theme consumes the published token package instead of a generated stylesheet copy. Rows: `UNDERSTORY-DESIGN-R001`, `UNDERSTORY-DESIGN-R001.1`, `UNDERSTORY-DESIGN-R001.2` (retired).
- **FR-002**: Both themes must meet the contrast targets. Rows: `UNDERSTORY-DESIGN-R002`.
- **FR-003**: Appearance must follow the system unless the person picks one. Rows: `UNDERSTORY-DESIGN-R003`.
- **FR-004**: Screens must be built from one set of primitives with seven worded states. Rows: `UNDERSTORY-DESIGN-R004`, `UNDERSTORY-DESIGN-R005`.
- **FR-005**: No screen may hold its own colour, and the tab bar must use line icons with labels. Rows: `UNDERSTORY-DESIGN-R006`.
- **FR-006**: The typeface must ship inside the app, and the app must follow rotation and the system text size. Rows: `UNDERSTORY-DESIGN-R007`.
- **FR-007**: The app consumes overstory's published token package. Rows: `UNDERSTORY-DESIGN-R008`.
- **FR-008**: Spacing must come from the token scale. Rows: `UNDERSTORY-DESIGN-R009`.
- **FR-009**: The layout must respond to the window's width. Rows: `UNDERSTORY-DESIGN-R010`.
- **FR-010**: The theme must wear the additive 0.2.0 release: the surf, ink and line ramps carry the surface roles, and the roles the release leaves unchanged keep their names. Rows: `UNDERSTORY-DESIGN-R011`.

## Success Criteria

- **SC-001**: The theme equals the values of the published token package in both schemes. Rows: `UNDERSTORY-DESIGN-R008`.
- **SC-002**: 100% of the measured text pairs reach 4.5:1 and 100% of the measured boundary pairs reach 3:1 in both themes. Rows: `UNDERSTORY-DESIGN-R002`.
- **SC-003**: No file under `src/` outside `src/theme/` holds a colour literal. Rows: `UNDERSTORY-DESIGN-R006`.
- **SC-004**: No file under `src/app/` or `src/components/` holds a raw padding, margin or gap value. Rows: `UNDERSTORY-DESIGN-R009`.
- **SC-005**: Content fills the window below 40rem and forms a centred column of at most 40rem above it. Rows: `UNDERSTORY-DESIGN-R010`.
- **SC-006**: Every remapped role equals its 0.2.0 token in both schemes, and the contrast targets of SC-002 still hold after the remap. Rows: `UNDERSTORY-DESIGN-R011`, `UNDERSTORY-DESIGN-R002`.

## Assumptions

- A-1: overstory publishes no machine-readable token package. Status: resolved-by-fact UNDERSTORY-DESIGN-R008. Decision: the package exists (`@knuckles-team/arbora-design-tokens` 0.1.0) and the app consumes it. The change deletes the generator and its check. See research.md D-5.
- A-2: The browser app bundles one open-licence typeface in four weights. Status: resolved-by-fact OVERSTORY-DESIGN-R008. Decision: the app embeds the same four weights at build time.

## Why a new spec

UNDERSTORY-SURFACES owns what each screen does. No spec owned how the screens look or where the values come from. No spec kept them equal to the browser app's values. The tokens, the generator, the theme and the primitives form one capability with its own failure modes.

## Scope and interfaces

Owned: `src/theme/`, `src/components/ui.tsx` and the look of every route. Consumed: the published token package `@knuckles-team/arbora-design-tokens`. Non-goals: the 3D city scene, wallpaper effects and the browser app's glass blur, which a phone surface does not need.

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
| FR-008 | `UNDERSTORY-DESIGN-R009` | plan.md Phase 1. | T-012 | |
| FR-009 | `UNDERSTORY-DESIGN-R010` | plan.md Phase 1. | T-013 | |
| FR-010 | `UNDERSTORY-DESIGN-R011` | plan.md Cross-repo seams. | T-014 | |
