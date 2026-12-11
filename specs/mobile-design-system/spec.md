# UNDERSTORY-DESIGN — Mobile design system

Owner: understory. Cross-repo IDs: OVERSTORY-DESIGN-R015 (the canonical token source this app consumes).

## Delivery mapping

Component: Mobile
Part: understory.design — Design

## Why a new spec

The repository's specs were searched before creating this family: `UNDERSTORY-ACCESS` owns deployment, sign-in and session; `UNDERSTORY-DOOR` owns the served-operation client and its error state; `UNDERSTORY-SURFACES` owns navigation and the screens. No row in any of them owns the app's design language or its token source, so the capability gets its own family here.

## User Scenarios & Testing

### User Story 1 - One design language on the phone (Priority: P1)

As a person using the Arbora mobile app, I see the ecosystem's design language on my phone: the app's colours, type scale, spacing and corner radii are the canonical token values, so the app and the browser share one palette without anyone hand-porting it.

**Acceptance Scenarios**:

1. **Given** the design-token package is installed, **When** the theme module is regenerated, **Then** the generated module equals the package's mobile-subset values and the screens read the package's dark-theme values.
2. **Given** the generated module is hand-edited or the package payload changes without regeneration, **When** the drift check runs, **Then** it fails naming the drifted file.

### Edge Cases

- A colour token without a dark override keeps its light value (the package's DTCG semantics).
- A token reference that names a missing token fails the generator instead of being guessed.
- Dimension tokens are consumed as rem dimensions converted to px; a dimension outside rem (the reading measure, in ch) and the material group's web-chrome render parameters (glass blur, shell alpha) are not consumed by the mobile theme and are not emitted. Any other token type inside a consumed group fails the run.

## Requirements

- **FR-001**: The app's design language is generated from the design-token package and a drift check keeps it in step. Rows: `UNDERSTORY-DESIGN-R001`, `UNDERSTORY-DESIGN-R001.1`, `UNDERSTORY-DESIGN-R001.2`.

## Success Criteria

- **SC-001**: The generated theme equals the package's mobile-subset values, and any divergence fails the drift check. Rows: `UNDERSTORY-DESIGN-R001`, `UNDERSTORY-DESIGN-R001.1`, `UNDERSTORY-DESIGN-R001.2`.

## Assumptions

- The design-token package is consumed as a pinned vendored payload (`vendor/design-tokens/`) until the package is published; the dependency pin flips to the published version after publication.
- The app ships the dark theme level: the generated module carries both themes and the screens read the dark values.
- Motion is state feedback owned by the app; it is outside the mobile subset and stays app-side.
