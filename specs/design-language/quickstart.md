# UNDERSTORY-DESIGN — Quickstart

Run the design proofs and the drift check:

```bash
npm test -- tests/design-tokens.test.js tests/design-theme.test.tsx tests/design-ui.test.tsx tests/runs.test.tsx
npm run tokens -- --check
```

Regenerate after overstory changes its tokens:

```bash
npm run tokens
```

The device proof: build the app and open every route. Check each in light and dark, at a large system font size and in landscape. Every state must read in words. No refusal may sit under an empty state.
