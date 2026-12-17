# Native IDE embed contract

Provider: arbora-ide IDE-PACKAGE-R001.4
Provider: arbora-ide IDE-PACKAGE-R001.6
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

- The build vendors the embed. `ide.lock.json` pins the package version and its integrity value. The script fetches the release tarball from the public package index and unpacks `dist/embed` into `assets/ide/`. The package is never an npm dependency of the app.
- The page `dist/embed/index.html` reads `window.arboraIdeHost = { transport, shell, platform, bundleVersion }`. The app sets `platform` to `mobile`. The page waits 2000 ms for the `arbora-ide:host` event, then shows the labelled demo workspace.
- The web view and the app exchange JSON messages through `window.ReactNativeWebView.postMessage`. A request holds `{ id, type, ... }` and the reply holds the same `id`.
- `invoke(op, params)` replies with the Arbora result, or `{ code: "UNAVAILABLE" | "REFUSED" | "TIMEOUT", detail? }`. The detail holds the Arbora code. `dist/source/operations.json` lists every allowed operation.
- `openChannel(kind, params)` opens one app-held socket per channel. Kinds are `watch`, `terminal`, `lsp`, `dap`, `task`, `collab` and `presence`. Frames relay as messages with their sequence numbers. `resume(fromSeq)` and `close` pass through.
- A write returns `{ plan_ref, summary, expires_at }` first. The page raises `arbora-ide:confirm`, and the app resends with `plan_ref` and `execute: true` after the person confirms.
- `shell` holds `keyRow`, `durableStore`, `biometric`, `voice`, `share` and `clipboard`. `filePicker` is absent. A call to an absent capability replies `SHELL_CAPABILITY_ABSENT`, and the page uses its declared fallback.
- `durableStore.get`, `put` and `delete` take a key under a workspace id and return JSON. The app keeps the values in a native database, never in web storage.
- `biometric.confirm(reason)` replies `{ confirmed: boolean }` and nothing else.
- The page raises the `connection` state `online` or `offline` from the app's connectivity events. The page raises `review` with `{ workspace, draft, hunks }`. The app answers a review link with `dispatch({ type: "review.open", draft, hunk })`.
- The app and the page never exchange a token, a header or a cookie.

## Refusal codes

- `REFUSED`: the operation is not listed, or Arbora refused it. The detail holds the Arbora code.
- `UNAVAILABLE`: the door is not reachable or the app has no session.
- `TIMEOUT`: the door gave no answer in time.
- `SHELL_CAPABILITY_ABSENT`: the device lacks the capability, or the person denied its permission.
- `HOST_ORIGIN_REFUSED`: a navigation left the bundle, or the page loaded from an origin the app did not declare.
- `OFFLINE_CONFLICT`: queued edits overlap the new base. The app shows its conflict sheet.
- `UNAVAILABLE_OFFLINE`: a feature that needs the workspace host ran offline. The page shows the worded state.

## Authoritative types

`WorkspaceSource`, `ShellBridge`, `ArboraTransport` and `IdeHandle` in the `@knuckles-team/arbora-ide` package (`src/source/` and `src/ide/`). The door client types are in `src/lib/arbora/client.ts` of this repository.

## Test vectors

`tests/fixtures/arbora/*.json` in the `@knuckles-team/arbora-ide` package; `tests/ide-bridge.test.ts` and `tests/helpers/` in this repository.
