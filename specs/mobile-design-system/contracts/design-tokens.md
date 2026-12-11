# Design-token package seam

Provider: overstory OVERSTORY-DESIGN-R015
Consumer: understory UNDERSTORY-DESIGN-R001.1, UNDERSTORY-DESIGN-R001.2

The `@arbora/design-tokens` package is the ecosystem's canonical design source.
Until the package is published, this repository consumes its payload as a
vendored copy (`vendor/design-tokens/`, pinned to the owner repository's main
tree at adoption time) through a `file:` dependency; after publication the pin
flips to the published version.

## Wire shape

- `@arbora/design-tokens/json` (`tokens.json`): the canonical token groups the mobile theme consumes — color, material, typography, spacing, radius. Each token is a DTCG entry: `$type`, `$value` (a literal, a `{group.name}` reference, or a modern colour string) and, for colours, `$extensions.dark` (the dark-theme override). The generator resolves references recursively and reads each colour's dark override from `$extensions.dark`.
- The package's exports map is the only consumer surface; no file inside the package is imported directly by app code.

## Refusal codes

- A token reference naming a missing token fails the generator instead of being guessed.
- A token type the mobile theme does not consume inside a consumed group fails the generator instead of being emitted.
- The drift check (`node scripts/tokens.js check`) fails when the committed generated module differs from the payload, naming the drifted file.

## Authoritative sources

- Provider: `packages/design-tokens/` in the overstory repository (canonical `tokens.json`, generated `tokens.ts`, the compile step shipping `dist/`).
- Consumer: `scripts/tokens.js`, `src/theme/tokens.generated.ts`, `src/theme.ts` in this repository.

## Test vectors

- `tests/design-tokens.test.ts::theme_values_equal_the_package_payload` (UNDERSTORY-DESIGN-R001.1)
- `tests/design-tokens.test.ts::drift_check_fails_on_a_tampered_theme` (UNDERSTORY-DESIGN-R001.2)
