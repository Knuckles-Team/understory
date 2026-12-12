# Understory — agent guide

Understory is the Arbora mobile app (Expo, React Native, TypeScript strict). It
is a frontend: it shows what a person sees and does on a phone. Every read and
effect goes through Arbora's served operations. Route features with the
[ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md);
this repository's prefix is `UNDERSTORY-`.

## Spec-driven development

1. Read [.specify/memory/constitution.md](.specify/memory/constitution.md).
2. Find the owning spec in [specs/README.md](specs/README.md) and extend it. Follow the
   [spec standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/spec-standard.md).
3. Write no code for a row that is not in `specs/`. An operation the app needs and
   Arbora does not serve is a row in Arbora, not client code.
4. Bind each test to its row with a `// spec: UNDERSTORY-...` line above the test.
5. Put `Spec: <row ID>` directly above the `Co-Authored-By:` line of the commit.

## Commands

```bash
npm ci               # install the locked dependencies
npm run typecheck    # tsc --noEmit
npm run lint         # eslint, zero warnings
npm test             # jest (jest-expo preset)
npx expo-doctor      # dependency and config health
npx expo install <package>   # add a dependency at the SDK-compatible version
```

Run the type check, the lint and the tests before calling a change done.

## Expo changes between SDKs

Expo ships breaking changes in every SDK release. Before touching an Expo or
React Native API, read the major version of `expo` in `package.json` and the
matching versioned docs at `https://docs.expo.dev/versions/v<major>.0.0/`.
The index at https://docs.expo.dev/llms.txt lists the current pages.

## Rules

- Routes live in `src/app/`; every file there is a screen. Keep other code outside it.
- `android/` and `ios/` are generated (continuous native generation). Never edit or
  commit them; change `app.json`, `app.config.js` or a config plugin.
- A deployment is build-time configuration (see the README). Never commit a door
  URL, an issuer, a certificate, a host name or an address of a real deployment.
- Show served data or an honest loading, empty or error state. Never swallow a
  refused read and never invent a value.
- Build every screen from `src/components/ui.tsx` and `src/theme`. No colour literal
  outside `src/theme/`. `src/theme/tokens.package.ts` reads the published token
  package `@knuckles-team/arbora-design-tokens`; bump the pinned version to take a
  new token release.
- No suppressions: no `eslint-disable`, `@ts-ignore` or `@ts-expect-error`.
- Tests use the jest fake clock and never change the process environment.
