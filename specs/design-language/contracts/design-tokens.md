# Design tokens seam

Provider: overstory OVERSTORY-DESIGN-R002
Consumer: understory UNDERSTORY-DESIGN-R008, UNDERSTORY-DESIGN-R011

## Wire shape

The provider publishes the tokens as `@knuckles-team/arbora-design-tokens`: the DTCG source `tokens.json` compiled to a typed module. The consumer reads 38 colour tokens (for example `background`, `primary`, `button-neutral`, `status-info-surface`) and the scales `text-*`, `text-*-leading`, `space-*`, `radius-*`, `target-*`, `control-height`, `record-height`, `panel-padding`, `motion-*` and `elevation-0` to `elevation-3`. The full list is `ROLES` and the scale tables in `src/theme/tokens.package.ts`.

Accepted value forms: six-digit hex colours, `rgb(r g b / a%)`, `rem` lengths, `ms` durations, `cubic-bezier(...)` easings and box-shadow lists. The consumer pins the package version exactly in the lockfile.

## Refusal codes

None. The published package is a fixed, versioned artefact. The consumer converts its values at import time. The version pin carries the drift guarantee. The generator's `TOKENS_MISSING`, `TOKENS_UNSUPPORTED`, `TOKENS_SOURCE_UNREADABLE` and `TOKENS_DRIFT` retired with the generator; see research.md D-5.

## Authoritative types

- Provider: `tokens.json` and the compiled typed module of `@knuckles-team/arbora-design-tokens`.
- Consumer: `tokens` in `src/theme/tokens.package.ts`, read through `makeTheme` in `src/theme/index.tsx`.

## Test vectors

- `tests/design-theme.test.tsx`
