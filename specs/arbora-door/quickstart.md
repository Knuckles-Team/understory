# UNDERSTORY-DOOR — Quickstart

Run the client proof:

```bash
npm test -- tests/client.test.ts tests/ops.test.ts tests/error-banner.test.tsx
```

The served proof on a device: build with `UNDERSTORY_ARBORA_URL` and `UNDERSTORY_OIDC_ISSUER`, sign in, open **Settings** and press **Test connection**. The app calls `agents.tasks.list` and shows the registry digest, or the refusal banner with its request id.
