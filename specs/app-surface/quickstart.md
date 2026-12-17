# UNDERSTORY-SURFACES — Quickstart

Run the screen proofs:

```bash
npm test -- tests/runs.test.tsx tests/task-detail.test.tsx tests/approvals.test.tsx tests/elevation.test.tsx tests/chat.test.tsx tests/activity.test.tsx tests/city.test.tsx tests/settings.test.tsx tests/session-gate.test.tsx
```

Run the Code tab proofs (planned):

```bash
npm test -- tests/ide-route.test.tsx tests/ide-bridge.test.ts tests/ide-shell.test.tsx tests/ide-layout.test.tsx tests/ide-offline.test.ts tests/ide-review-link.test.tsx tests/ide-terminal.test.tsx tests/store-compliance.test.ts tests/ide-a11y.test.tsx tests/vendor-ide.test.js
```

The device journey `e2e/ide-device.test.ts` runs on emulators and a device farm.

The served proof on a device: build for a deployment, sign in and open Runs. The tab must list the owned tasks or show a clean empty state, with no `INTERNAL` banner.
