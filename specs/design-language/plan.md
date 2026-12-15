# UNDERSTORY-DESIGN — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

`src/theme/tokens.package.ts` reads overstory's published token package and maps it onto the app's roles and scales. `src/theme/index.tsx` turns the tokens into a light and a dark theme. It picks one from the system setting or the person's choice. `src/components/ui.tsx` holds the primitives, and every route builds its styles from the theme with `useStyles`.

## Technical Context

- **Language/Version**: TypeScript 6 (strict)
- **Primary Dependencies**: Expo SDK 58, the published token package `@knuckles-team/arbora-design-tokens`, the font config plugin, the bundled typeface and line-icon packages
- **Storage**: device storage key `understory.appearance.v1`
- **Testing**: jest with the jest-expo preset and React Native Testing Library
- **Target Platform**: Android now, iOS later
- **Project Type**: mobile app
- **Performance Goals**: styles are rebuilt only when the theme changes
- **Constraints**: no colour literal outside `src/theme/`; no raw padding, margin or gap under `src/app/` and `src/components/`; contrast 4.5:1 for text and 3:1 for boundaries
- **Scale/Scope**: 38 colour roles per scheme; 11 routes

## Constitution Check

- `R-I` The phone shows; arbora decides: pass. The change adds no data call.
- `R-II` Honest states: pass. A refused read now replaces the empty state instead of sitting under it.
- `R-III` A deployment is build-time configuration: pass. The token source is a published package; no deployment fact is added.
- `R-IV` Generated native projects stay generated: pass. Fonts are embedded through the font config plugin in `app.json`.

## Project Structure

```
src/theme/tokens.package.ts     new, maps the published token package
src/theme/index.tsx             new, the theme, appearance and contrast
src/components/ui.tsx           rewritten primitives
src/app/**                      every route on useStyles and the primitives
app.json                        orientation, appearance, embedded fonts
tests/design-*.test.*           new
```

## Phase 0: Research

Unknowns and their resolution are in [research.md](research.md).

## Phase 1: Design

1. **Owner.** overstory owns the token values; understory owns their phone form and the primitives.
2. **Cohesion.** Token values live in one mapping module over the published package; everything that reads them goes through `src/theme/index.tsx`.
3. **Dependency direction.** Routes import `src/components` and `src/theme`; the theme imports nothing from a route.
4. **Interface depth.** `useStyles(factory)` hides the theme context and memoisation behind one call.
5. **Special cases.** None: a refusal always goes through `ErrorBanner`, and every state through `StatusMessage`.
6. **State.** Appearance is `system`, `light` or `dark`; an unknown stored value reads as `system`.
7. **Environment.** The token source is the published package; its version is pinned in the lockfile.
8. **Width.** The browser app's phone breakpoint is 40rem. At the same 16-per-rem basis, the theme carries it as `layout.wide`. Below it the content fills the window; at or above it `Screen` centres a column no wider than it (UNDERSTORY-DESIGN-R010).

## Phase 2: Task approach

Build the theme and the primitives first. Then move each route in tab order, the native config and the device pass. The token source began as a generator over the stylesheet. UNDERSTORY-DESIGN-R008 replaces it with the published package.

## Complexity Tracking

The theme reads the published token package `@knuckles-team/arbora-design-tokens` through `src/theme/tokens.package.ts` (UNDERSTORY-DESIGN-R008). The change deletes the generated file and its drift check. The lockfile pins the package version, which carries the drift guarantee the check bought.

## Build contract

`npm run typecheck`, `npm run lint` (zero warnings) and `npm test`.

## Production caller chain

`RootLayout` (`src/app/_layout.tsx:83`) -> `ThemeProvider` (`src/theme/index.tsx:81`) -> `TabsLayout` (`src/app/(tabs)/_layout.tsx:15`) -> `RunsScreen` (`src/app/(tabs)/runs.tsx:65`) -> `ErrorBanner` (`src/components/ui.tsx:104`) -> `useStyles` (`src/theme/index.tsx:120`).

## Cross-repo seams

- overstory OVERSTORY-DESIGN-R002: the documented tokens. overstory published them as `@knuckles-team/arbora-design-tokens` 0.1.0. UNDERSTORY-DESIGN-R008 consumes the package and deletes the generator.
