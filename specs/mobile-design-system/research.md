# UNDERSTORY-DESIGN — Research

## Grounding

- Existing row: UNDERSTORY-DESIGN-R001.
- Caller: `src/theme.ts:1` — the theme module every screen imports; its hand-written palette is replaced by values derived from the generated module.

## Assumptions

- A-1: The design-token package is not published yet. Status: decided D-1. Decision: consume the pinned vendored payload from the owner repository's main tree and flip the dependency pin to the published version after publication.
- A-2: The app ships the dark theme level. Status: decided D-2. Decision: the generated module carries both themes; `src/theme.ts` reads the dark values, matching the app's existing language.

## Decisions

- D-1: Vendor the package payload under `vendor/design-tokens/` and depend on it with a `file:` dependency. Reason: the package ships from the owner repository's tree until publication, and a vendored payload keeps `npm ci` hermetic; the rejected alternative was a git dependency, which installs the owner repository's root package, not the token package.
- D-2: Generate a dedicated theme module instead of importing the package's typed module directly in the screens. Reason: the mobile subset (rem-to-px conversion, colour normalization, dark-level selection) is app-side presentation policy; the rejected alternative was consuming the typed module verbatim in `src/theme.ts`, which would spread conversion logic across every screen.

## Gap sweep

- crud: n/a: the change generates files; it introduces no record store.
- consumers: UNDERSTORY-DESIGN-R001.1 — every screen-facing value in `src/theme.ts` is asserted against the package payload.
- config: UNDERSTORY-DESIGN-R001.2 — the CI drift job is the configuration surface.
- docs: UNDERSTORY-DESIGN-R001.1 — the generated module header documents the generation command and the subset.
- observability: n/a: a build-time generator has no runtime surface to observe.
- security-privacy: n/a: the payload is committed design data; no secret is read.
- performance: n/a: generation runs in well under a second; the app reads constants.
- deploy: UNDERSTORY-DESIGN-R001.2 — the drift check fails CI on divergence, so a stale theme cannot ship.
- non-goals: UNDERSTORY-DESIGN-R001 — motion stays app-side (outside the mobile subset); the light theme level is carried but not rendered.

## Contradictions

- same-repo: none found.
- cross-repo-index: none found with pipelines-hook spec-id-index.
- constitution: none found.
- ecosystem-boundaries: none found — the app renders what the token package declares; the token source stays in its owner repository.

## Alternatives

- Scraping the owner repository's stylesheet instead of consuming the package. Rejected: the stylesheet is itself a generated artifact of the canonical token source; the plan of record (the token lane's adoption plan) consumes the package payload instead.

## Review

- Author: Qwen4 (opencode), lane tokens-adopt.
- Reviewer: pending — the spec-readiness review is filled by a reviewer other than the author before landing (pipelines spec-standard, Path B step 5).
- R-1: none recorded. Closed by: UNDERSTORY-DESIGN-R001.1
