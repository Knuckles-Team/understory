# Served operations seam

Provider: arbora ARBORA-HOST-R001.2.3
Consumer: understory UNDERSTORY-DOOR-R001

## Wire shape

Request: `POST <door>/api/v1/ops/<operation id>` with a JSON object of params. Headers: `Authorization: Bearer <access token>`, `Content-Type: application/json`, `X-Request-ID: <uuid>`, and for effects `Idempotency-Key: <uuid>`. An approved plan adds `Arbora-Plan-Ref`.

Response: `{"ok": true, "result": <value>, "meta": {"registry_digest": "...", "api_version": "..."}}` or `{"ok": false, "error": {"code": "...", "message": "...", "retryable": bool, "request_id": "...", "details": {...}}}`.

Operations the app calls today: `agents.tasks.list`, `agents.tasks.get`, `agents.tasks.cancel`, `agents.run`, `access.elevation.list`, `access.elevation.request`, `access.elevation.approve`, `access.elevation.revoke`.

## Refusal codes

- The door's codes pass through unchanged, for example `UNAUTHENTICATED`, `FORBIDDEN`, `INVALID_ARGUMENT` and `INTERNAL`.
- `BAD_OP_ID`: the client refused a malformed operation ID before any call.
- `NO_CREDENTIAL`: no session; the client made no call.
- `NETWORK_ERROR`: the door was unreachable or the call passed 25 s.
- `BAD_RESPONSE`: the body was not an envelope.
- `HTTP_ERROR`: an error status carried a success envelope.
- `UNKNOWN_REFUSAL`: a refusal envelope carried no code.

## Authoritative types

- Provider: the arbora operation registry and invoke API (`arbora/api/http/app.py` in the arbora repository).
- Consumer: `src/lib/arbora/client.ts`.

## Test vectors

- `tests/client.test.ts`
