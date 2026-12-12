# UNDERSTORY-DESIGN — Research

## Grounding

- Entry point: `src/app/_layout.tsx:83` wraps the app in the theme provider.
- Caller: `src/app/(tabs)/runs.tsx:65` renders a refusal through `ErrorBanner`.
- Caller: `src/app/settings.tsx:31` sets the appearance.
- Data store: device storage key `understory.appearance.v1` at `src/theme/index.tsx:66`.
- Contract: overstory's published token package `@knuckles-team/arbora-design-tokens`, whose values come from overstory's `src/index.css` custom properties.
- Existing row: UNDERSTORY-DOOR-R002 defines the refusal the banner shows.
- Cross-repo row: OVERSTORY-DESIGN-R002 documents the tokens and their contrast targets.

## Source of the design language

overstory's `src/index.css` declares the tokens as custom properties on `:root` (light) and `.dark`. They cover colour roles, glass materials, and button and status colours. The type scale has six steps, from 12/16 to 28/36. Spacing runs from 4 to 32, radii are 8, 12 and 16, and elevations run from 0 to 3. Motion lasts 150 to 220 ms with one standard easing. Touch targets are 24 and 44.

The browser cards are bordered with a 12 radius. Buttons are 36 high with an 8 radius and medium 14 text. The status message has seven states, and its words always carry the state. The refusal card has a semibold title, a muted body and one action. The pipelines architecture explorer uses the same typeface, glass materials and text-first delivery states.

## Assumptions

- A-1: overstory publishes no machine-readable token package. Status: resolved-by-fact UNDERSTORY-DESIGN-R008. Decision: overstory published the tokens as `@knuckles-team/arbora-design-tokens` 0.1.0. The app consumes the package (`src/theme/tokens.package.ts`), and the change deletes the generator and its drift check. D-1 records the generator era.
- A-2: The browser app bundles one open-licence typeface in four weights. Status: resolved-by-fact OVERSTORY-DESIGN-R008. Decision: the app embeds the same four weights through the font config plugin.
- A-3: Glass blur is part of the browser look. Status: decided D-3. Decision: the phone uses the opaque glass colours without blur. Blur behind scrolling content costs frames on mid-range phones. It adds nothing to legibility.
- A-4: The browser buttons are 36 high. Status: decided D-4. Decision: phone actions use the 44 dp comfortable target, which overstory also defines.

## Gap sweep

- crud: n/a: no record is created.
- consumers: UNDERSTORY-DESIGN-R006
- config: UNDERSTORY-DESIGN-R007
- docs: UNDERSTORY-DESIGN-R001
- observability: UNDERSTORY-DESIGN-R005
- security-privacy: n/a: the source is public and nothing leaves the device.
- performance: UNDERSTORY-DESIGN-R004
- deploy: UNDERSTORY-DESIGN-R007
- non-goals: n/a: the 3D city scene, wallpaper effects and glass blur stay in the browser app; see Alternatives

## Contradictions

- same-repo: C-1 Runs and Activity showed an empty state together with a refusal, against UNDERSTORY-SURFACES-R007. Resolution: resolved UNDERSTORY-DESIGN-R005
- cross-repo-index: none found against OVERSTORY-DESIGN-R002, OVERSTORY-DESIGN-R006 and OVERSTORY-DESIGN-R008
- constitution: C-2 A refusal under an empty state reads as an empty result, against `R-II`. Resolution: resolved UNDERSTORY-DESIGN-R005
- ecosystem-boundaries: none found; overstory owns the token values and understory consumes them

## Alternatives

- Copy the values by hand into the theme. Rejected: no check notices when the browser app changes them.
- Parse the stylesheet at run time. Rejected: the phone has no stylesheet engine. The app needs network access to style itself.
- Wait for a shared package before changing the look. Rejected: overstory has no such package; the generated file and its check serve until UNDERSTORY-DESIGN-R008.
- Port the glass blur. Rejected: the opaque glass colours keep legibility without the frame cost; see A-3.

## Decisions

- D-1: Generate one file from overstory's stylesheet and fail CI on drift until a package exists. Superseded by D-5.
- D-3: Opaque glass colours, no blur.
- D-4: Phone actions use the 44 dp comfortable target.
- D-5: Supersede the generator family with the published token package. The change retires the generator family: UNDERSTORY-DESIGN-R001, R001.1 and R001.2. `UNDERSTORY-DESIGN-R008` consumes `@knuckles-team/arbora-design-tokens` 0.1.0. The change deletes the generator (`scripts/tokens.js`) and its drift check. The theme reads the package's values through `src/theme/tokens.package.ts`. The version pin carries the drift guarantee D-1 bought.

## Review

- Author: the understory lane agent
- Reviewer: self-review only; no independent review yet
