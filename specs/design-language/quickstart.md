# UNDERSTORY-DESIGN — Quickstart

Run the design proofs:

```bash
npm test -- tests/design-tokens.test.js tests/design-theme.test.tsx tests/design-ui.test.tsx tests/runs.test.tsx
```

The token values come from the published package `@knuckles-team/arbora-design-tokens`. A dependency bump in `package.json` takes a new package version. The bound theme test checks the bump.

The device proof: build the app and open every route. Check each in light and dark, at a large system font size and in landscape. Every state must read in words. No refusal may sit under an empty state.
