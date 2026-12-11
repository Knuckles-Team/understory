# UNDERSTORY-DESIGN — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The app's theme becomes a generated artifact of the `@knuckles-team/arbora-design-tokens` package (the groups the mobile theme consumes: color, material, typography, spacing, radius). `scripts/tokens.js` reads the installed package payload and writes `src/theme/tokens.generated.ts`; `src/theme.ts` keeps its export surface and derives every value from that module. A `check` mode plus a bound test and a CI job keep the generated module in step with the payload.

## Technical Context

- **Language/Version**: TypeScript strict (Expo SDK line declared in `package.json`); the generator is plain Node CommonJS.
- **Primary Dependencies**: `@knuckles-team/arbora-design-tokens` (the published package, pinned at an exact version).
- **Storage**: none; the lock file pins the published payload.
- **Testing**: jest (jest-expo preset); the bound tests live in `tests/design-tokens.test.ts`.
- **Target Platform**: the Expo/React Native phone app.
- **Project Type**: mobile frontend.
- **Performance Goals**: the generator and the check run in well under a second.
- **Constraints**: no hand-written palette values remain in `src/theme.ts`; modern colour syntax is normalized to the comma form React Native parses; rem dimensions convert to px.
- **Scale/Scope**: one token source, one generated module, one theme module, one check.

The unknowns and their resolutions are in [research.md](research.md).

## Constitution Check

- `R-I` The phone shows; arbora decides: pass. The theme renders token values; no decision moves into the app.
- `R-II` Honest states: pass. The drift check fails the build instead of shipping a stale theme.
- `R-III` A deployment is build-time configuration: pass. The payload is published design data; no deployment value is read.
- `R-IV` Generated native projects stay generated: pass. No native project changes.

## Project Structure

```
package.json                     existing, the exact-version pin on the package
package-lock.json                existing, the locked published payload
scripts/tokens.js                new, generate + check
src/theme/tokens.generated.ts    new, the generated theme module
src/theme.ts                     existing, rewired to the generated module
tests/design-tokens.test.ts       new, the bound audits
.github/workflows/ci.yml          existing, the drift job
.config/pre-commit.yaml            existing, the drift hook
```

## Phase 0: Research

Unknowns and their resolution are in [research.md](research.md).

## Phase 1: Design

- **Owner.** `UNDERSTORY-DESIGN` owns the mobile design language; the canonical token source stays in the token package's owner repository.
- **Cohesion.** One generator, one generated module, one theme module; the screens keep importing `src/theme.ts` unchanged.
- **Dependency direction.** `src/theme.ts` -> `src/theme/tokens.generated.ts` -> the installed package payload; nothing else reads the payload.
- **Interface depth.** The screens keep the existing `theme`, `palette`, `type`, `space`, `radius`, `motion` and `target` exports; only their provenance changes.
- **Special cases.** Colours without a dark override keep their light value; references resolve recursively; a non-rem dimension is outside the mobile subset.
- **State.** None; generation is a pure read-render-write of committed files.
- **Environment.** The published package at the exact pin is the payload; the lock file holds it byte-stable.

## Phase 2: Task approach

Tasks follow the rows, producer first.

## Complexity Tracking

none

## Build contract

The change must pass: `npm run typecheck`, `npm run lint` (zero warnings), `npm test`, the repository pre-commit hooks (`uvx pre-commit run --config .config/pre-commit.yaml --all-files`) and the CI drift job (`node scripts/tokens.js check`).

## Production caller chain

`src/theme.ts` (the theme every screen imports) reads `src/theme/tokens.generated.ts`, which `scripts/tokens.js` writes from the installed package payload (`@knuckles-team/arbora-design-tokens/json` through the package exports). The effect boundary is the screen-facing exports of `src/theme.ts`, whose values are unchanged by this change.

## Cross-repo seams

- overstory OVERSTORY-DESIGN-R015: the `@knuckles-team/arbora-design-tokens` payload this app consumes; see [contracts/design-tokens.md](contracts/design-tokens.md).
