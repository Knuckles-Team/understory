# Design tokens seam

Provider: overstory OVERSTORY-DESIGN-R002
Consumer: understory UNDERSTORY-DESIGN-R001

## Wire shape

The provider declares CSS custom properties in `src/index.css`: light values on `:root` and dark overrides on `.dark`. The consumer reads 38 colour properties (for example `--background`, `--primary`, `--button-neutral`, `--status-info-surface`) and the scales `--text-*`, `--text-*-leading`, `--space-*`, `--radius-*`, `--target-*`, `--control-height`, `--record-height`, `--panel-padding`, `--motion-*` and `--elevation-0` to `--elevation-3`. The full list is `ROLES` and `SCALARS` in `scripts/tokens.js`.

Accepted value forms: six-digit hex colours, `rgb(r g b / a%)`, `rem` lengths, `ms` durations, `cubic-bezier(...)` easings and box-shadow lists.

## Refusal codes

- `TOKENS_MISSING`: a required property or block is absent.
- `TOKENS_UNSUPPORTED`: a value uses a form the consumer does not convert.
- `TOKENS_SOURCE_UNREADABLE`: the stylesheet cannot be read.
- `TOKENS_DRIFT`: the committed generated file differs from the generator's output.

## Authoritative types

- Provider: `src/index.css` of the overstory repository.
- Consumer: `tokens` in `src/theme/tokens.generated.ts`, read through `makeTheme` in `src/theme/index.tsx`.

## Test vectors

- `tests/design-tokens.test.js`
