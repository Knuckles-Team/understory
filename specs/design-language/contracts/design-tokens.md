# Design tokens seam

Provider: overstory OVERSTORY-DESIGN-R002

Provider: overstory OVERSTORY-DESIGN-R015.3

Consumer: understory UNDERSTORY-DESIGN-R001

Consumer: understory UNDERSTORY-DESIGN-R008

## Wire shape

The provider publishes `@knuckles-team/arbora-design-tokens`. Its `./json` export carries the DTCG token payload. The groups are `color`, `material`, `shadow`, `typography`, `spacing`, `radius` and `motion`. Each token holds `$type`, `$value` and the dark override under `$extensions.dark`.

The consumer reads 38 colour tokens, for example `color.background` and `material.button-neutral`. The full list is `ROLES` and `SCALARS` in `scripts/tokens.js`. The consumer pins the package at an exact version in `package.json`.

The accepted value forms are six-digit hex colours and `rgb(r g b / a%)` alphas. The consumer reads `rem` lengths and `ms` durations. It reads cubic-bezier easing arrays and shadow layer lists. An empty list reads as `none`.

## Refusal codes

- `TOKENS_MISSING`: a required token or group is absent.
- `TOKENS_UNSUPPORTED`: a value uses a form the consumer does not convert.
- `TOKENS_SOURCE_UNREADABLE`: the generator cannot resolve or read the installed package.
- `TOKENS_DRIFT`: the committed generated file differs from the generator's output.

## Authoritative types

- Provider: `packages/design-tokens/tokens.json` of the overstory repository.
- Consumer: `tokens` in `src/theme/tokens.generated.ts`, read through `makeTheme` in `src/theme/index.tsx`.

## Test vectors

- `tests/design-tokens.test.js`
