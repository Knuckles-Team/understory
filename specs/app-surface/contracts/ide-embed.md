# Native IDE embed contract

Retired: the provider package was never published. The consumer rows `UNDERSTORY-SURFACES-R020.1` to `UNDERSTORY-SURFACES-R020.10` are retired.

Provider: arbora-ide IDE-PACKAGE-R001.2
Provider: arbora-ide IDE-PACKAGE-R001.4
Provider: arbora-ide IDE-PACKAGE-R001.6
Provider: arbora ARBORA-OPS-R946.1
Provider: arbora-ide IDE-PACKAGE-R002.1
Provider: arbora-ide IDE-PACKAGE-R002.2
Provider: arbora-ide IDE-PACKAGE-R002.4
Provider: arbora-ide IDE-PACKAGE-R003.3

Provider: arbora-ide IDE-PACKAGE-R003.4
Provider: arbora-ide IDE-EDITOR-R003.1
Provider: arbora-ide IDE-EDITOR-R005.1
Provider: arbora-ide IDE-EDITOR-R005.2
Provider: arbora-ide IDE-EDITOR-R005.3
Provider: arbora-ide IDE-EDITOR-R005.5
Provider: arbora-ide IDE-EDITOR-R006.1
Provider: arbora-ide IDE-EDITOR-R006.2

Provider: arbora-ide IDE-EDITOR-R007.1
Provider: arbora-ide IDE-PROOF-R001.6

Consumer: understory UNDERSTORY-SURFACES-R020.1
Consumer: understory UNDERSTORY-SURFACES-R020.2
Consumer: understory UNDERSTORY-SURFACES-R020.3
Consumer: understory UNDERSTORY-SURFACES-R020.4
Consumer: understory UNDERSTORY-SURFACES-R020.5
Consumer: understory UNDERSTORY-SURFACES-R020.6
Consumer: understory UNDERSTORY-SURFACES-R020.7
Consumer: understory UNDERSTORY-SURFACES-R020.9

Consumer: understory UNDERSTORY-SURFACES-R020.10

## Wire shape

- The build vendors the embed. `ide.lock.json` pins the package version and its integrity value. The script fetches the release tarball from the public package index and checks its integrity value. It unpacks `dist/embed` and `dist/source/operations.json` into `assets/ide/` and runs `arbora-ide-embed --out assets/ide/embed`, which checks every file against the digest file. The package is never an npm dependency of the app.
- The page `dist/embed/index.html` reads `window.arboraIdeHost = { transport, shell, platform, bundleVersion }`. The app sets `platform` to `{ kind: "phone", os, hardwareKeyboard, allowedOrigins }`. `allowedOrigins` holds the origin of the bundled files. The page waits 2000 ms for the `arbora-ide:host` event, then shows the labelled demo workspace.
- The web view and the app exchange JSON messages through `window.ReactNativeWebView.postMessage`. A request holds `{ id, type, ... }` and the reply holds the same `id`.
- `invoke(op, params)` replies with the Arbora result, or `{ code: "UNAVAILABLE" | "REFUSED" | "TIMEOUT", detail? }`. The detail holds the Arbora code. `dist/source/operations.json` lists every allowed operation.
- `openChannel(kind, params)` opens one app-held socket per channel. Kinds are `watch`, `terminal`, `lsp`, `dap`, `task`, `collab` and `presence`. Frames relay as messages with their sequence numbers. `resume(fromSeq)` and `close` pass through.
- A write that needs confirmation resolves with a `PlanPreview`. The page raises the `confirm` event. The app calls `preventDefault`, shows a native sheet and sends the action `confirm.result` with `{ id, approved }`. The page resends with `plan_ref` and `execute: true`. The app never sets `execute`.
- `openChannel` makes the app call `workspace.channel.open`, then open a socket to `/api/v1/workspaces/{id}/channel/{kind}` with the one-use `channel_id` ticket.
- `shell` holds `keyRow`, `durableStore`, `biometric`, `voice`, `share` and `clipboard`. `filePicker` is absent. A call to an absent capability replies `SHELL_CAPABILITY_ABSENT`, and the page uses its declared fallback.
- `durableStore` follows the package `ShellBridge`: `get`, `put`, `delete`, `list` and `quota` over byte values. The app keeps them in a native database, never in web storage.
- `biometric.prompt(reason)` replies with a boolean and nothing else. It falls back to the device passcode.
- While the device reports no connection, the app rejects every call `UNAVAILABLE`, and the page sets its `connection` state to Offline.
- The page relays each handle event as a bubbling window event `arbora-ide:<event>` with the payload in `detail`, among them `review` with `{ workspace_id, draft_id, hunk_count }`. The page sets `window.arboraIde = { dispatch, getState }`. The app answers a review link with `dispatch({ type: "review.open", draft, hunk })`. It sends `platform.update` with `{ hardwareKeyboard }` and `connection.update` with `{ online }` the same way (`IDE-PACKAGE-R001.2`, `IDE-PACKAGE-R001.4`).
- The app lists pending drafts with `workspace.changeset.list` (`ARBORA-OPS-R946.1`) for its local notifications.
- The app and the page never exchange a token, a header or a cookie.

## Refusal codes

- `REFUSED`: the operation is not listed, or Arbora refused it. The detail holds the Arbora code.
- `UNAVAILABLE`: the door is not reachable or the app has no session.
- `TIMEOUT`: the door gave no answer within 5 s.
- `HOST_CONTRACT_UNSUPPORTED`: the major of `bundleVersion` differs from the package major. The page shows the worded state.
- `SHELL_CAPABILITY_ABSENT`: the device lacks the capability, or the person denied its permission.
- `HOST_ORIGIN_REFUSED`: a navigation left the bundle, or the page loaded from an origin the app did not declare.
- `OFFLINE_CONFLICT`: queued edits overlap the new base. The app shows its conflict sheet.
- `UNAVAILABLE_OFFLINE`: a feature that needs the workspace host ran offline. The page shows the worded state.

## Authoritative types

`WorkspaceSource`, `ShellBridge`, `ArboraTransport` and `IdeHandle` in the `@knuckles-team/arbora-ide` package (`src/source/` and `src/ide/`). The door client types are in `src/lib/arbora/client.ts` of this repository.

## Test vectors

`tests/fixtures/arbora/*.json` in the `@knuckles-team/arbora-ide` package; `tests/ide-bridge.test.ts` and `tests/helpers/` in this repository.
