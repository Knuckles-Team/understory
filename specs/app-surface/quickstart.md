# UNDERSTORY-SURFACES — Quickstart

Run the screen proofs:

```bash
npm test -- tests/runs.test.tsx tests/task-detail.test.tsx tests/approvals.test.tsx tests/elevation.test.tsx tests/chat.test.tsx tests/activity.test.tsx tests/city.test.tsx tests/settings.test.tsx tests/session-gate.test.tsx
```

The served proof on a device: build for a deployment, sign in and open Runs. The tab must list the owned tasks or show a clean empty state, with no `INTERNAL` banner.
