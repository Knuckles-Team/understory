# UNDERSTORY-SURFACES — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The screens live as expo-router routes under `src/app/`. Each reads and changes data through the wrappers in `src/lib/arbora/ops.ts`. Polling runs only in the foreground. Activity compares each pass with a stored baseline and posts local notifications.

## Technical Context

- **Language/Version**: TypeScript 6 (strict)
- **Primary Dependencies**: Expo SDK 58, expo-router, expo-notifications, AsyncStorage, react-native-webview; planned for the Code tab: `expo-sqlite`, `expo-local-authentication`, `expo-sharing`
- **Storage**: device storage for the chat thread, the activity baseline and the surface URLs. A native database for the Code tab offline queue
- **Testing**: jest with the jest-expo preset, React Native Testing Library and the expo-router test renderer
- **Target Platform**: Android now, iOS later
- **Project Type**: mobile app
- **Performance Goals**: one read per screen per poll interval. Intervals: 4 s chat, 5 s task, 15 s runs, 20 s approvals, 30 s activity
- **Constraints**: data only through the door; no decision in the app
- **Scale/Scope**: 30 tasks per list; 100 activity items

## Constitution Check

- `R-I` The phone shows; arbora decides: pass. Every screen calls the wrappers in `ops.ts`.
- `R-II` Honest states: pass. Activity no longer turns a refused read into an empty list.
- `R-III` A deployment is build-time configuration: pass. Surface URLs are the person's own settings.
- `R-IV` Generated native projects stay generated: pass. The planet view is a local module with a config plugin.

## Project Structure

```
src/app/(tabs)/_layout.tsx    existing
src/app/(tabs)/runs.tsx       existing
src/app/(tabs)/approvals.tsx  existing
src/app/(tabs)/chat.tsx       existing
src/app/(tabs)/activity.tsx   existing (refusals surface)
src/app/(tabs)/city.tsx       existing
src/app/(tabs)/code.tsx       new (R020.1)
src/lib/ide/                  new: transport, channel, shell, store, key row, conflict sheet
scripts/vendor-ide.mjs        new (R020.1)
src/app/task/[id].tsx         existing
src/app/elevation/new.tsx     existing
src/app/settings.tsx          existing
tests/*.test.tsx              new, one file per screen
src/app/+native-intent.ts     planned, the link entry
src/app/planet.tsx            planned, the planet screen
src/lib/planet/               planned, link, reader and state
modules/planet-view/          planned, the native view
docs/open-planet.md           planned, the install page
```

## Phase 0: Research

Unknowns and their resolution are in [research.md](research.md).

## Phase 1: Design

1. **Owner.** understory owns the screens; arbora owns every operation they call.
2. **Cohesion.** Each screen holds its own polling and confirmation; shared presentation lives in `src/components/ui.tsx`.
3. **Dependency direction.** Screens import `src/lib`; `src/lib` imports no screen.
4. **Interface depth.** none: each screen is a route component with no shared abstraction.
5. **Special cases.** Every refusal goes to `ErrorBanner`; no screen catches a refusal into an empty value.
6. **State.** Task and elevation statuses are the door's values; the app holds no lifecycle of its own.
7. **Environment.** The door URL is build-time configuration; the surface URLs are the person's settings.

### Shared planet

1. **Read only.** One writer keeps the log in order, and it is the session server. The phone reads.
2. **One rule set.** The kernel comes from the city release, so the phone and the browser agree on the ground. The renderer is this repository's own.
3. **Memory only.** The app keeps no planet data and no link on the device. This keeps `R-I`.
4. **The link chooses a place and nothing else.** The build and the session give the door, the account and the rights.
5. **Order.** Link and sign-in, reader and states, then the native view. The first two are useful with a refusal on every phone.

## Phase 2: Task approach

Navigation first, then each screen in tab order, then the planned origin check and approvals queue.

## Complexity Tracking

none

## Build contract

`npm run typecheck`, `npm run lint` (zero warnings) and `npm test`.

## Production caller chain

`TabsLayout` (`src/app/(tabs)/_layout.tsx:15`) -> `RunsScreen` (`src/app/(tabs)/runs.tsx:65`) -> `listTasks` (`src/lib/arbora/ops.ts:120`) -> `invoke` (`src/lib/arbora/client.ts:84`). The Activity catch that turned a refusal into an empty list is deleted.

## Cross-repo seams

- Approver notices: `ARBORA-OPS-R945.7`, `ARBORA-IDENTITY-R034`, `ARBORA-IDENTITY-R036`, `ARBORA-OPS-R945.10` and `ARBORA-OPS-R918.12` provide the texts and operations for `UNDERSTORY-SURFACES-R040` and `UNDERSTORY-SURFACES-R041` and `UNDERSTORY-SURFACES-R042`. Contract: [contracts/approver-notices.md](contracts/approver-notices.md).
- arbora ARBORA-OPS-R918.3: `approvals.decide`; see [contracts/approvals.md](contracts/approvals.md).
- arbora ARBORA-FLEET-R160.1, ARBORA-FLEET-R160.2 and ARBORA-FLEET-R160.3: the planet reads; see [contracts/city-planet.md](contracts/city-planet.md).
- arbora-city CITY-PACKAGE-R015: the ground kernel archive; see [contracts/planet-kernel.md](contracts/planet-kernel.md). The archive does not exist: the arbora-city v0.1.3 release ships the city kit only, so `UNDERSTORY-SURFACES-R030.5` and `UNDERSTORY-SURFACES-R030.8` are retired.
- `UNDERSTORY-SURFACES-R030.1` provides the planet link that arbora-city CITY-PERF-R019.7 opens; see [contracts/planet-link.md](contracts/planet-link.md).
- arbora-ide embed: `IDE-PACKAGE-R001.4`, `IDE-PACKAGE-R001.6`, `IDE-PACKAGE-R002.1`, `IDE-PACKAGE-R002.2`, `IDE-PACKAGE-R002.4`, `IDE-PACKAGE-R003.3`, `IDE-PACKAGE-R003.4`, `IDE-EDITOR-R003.1`, `IDE-EDITOR-R005.1` to `IDE-EDITOR-R005.5`, `IDE-EDITOR-R006.1`, `IDE-EDITOR-R006.2`, `IDE-EDITOR-R007.1` and `IDE-PROOF-R001.6` provide the bundle, the host object, the touch and offline behaviour and the parity journey. They serve rows `UNDERSTORY-SURFACES-R020.1` to `UNDERSTORY-SURFACES-R020.10`. See [contracts/ide-embed.md](contracts/ide-embed.md). The transport rides on `UNDERSTORY-DOOR-R001`. The package was never published, and the rows it serves are retired.

### Native IDE on the phone (UNDERSTORY-SURFACES-R020)

Retired: the arbora-ide provider never published its package, so rows `UNDERSTORY-SURFACES-R020.1` to `UNDERSTORY-SURFACES-R020.10` are retired. The section below records the design the rows held while the provider was expected.

Stage S3 of the native IDE program. The Code tab hosts the editor in `react-native-webview`. The app is the shell. It holds the credentials, the durable store, the key row, the biometric check and the notifications. The page is a bundled build artifact.

Dependency rule. The ecosystem boundaries table lets understory depend only on the Arbora served-operation HTTP contract. The editor is therefore a vendored build artifact. The build fetches it with an integrity check and a digest check. It is never an npm dependency in `package.json`. The boundaries table states the same rule.

A phone is never a location. Every workspace runs at a workspace host, and the phone is only a client.

Web storage on a phone web view may be evicted. The shell provides a durable native database, and the editor queues offline edits there.

Store rules. The app downloads and runs no code that changes features. A thin client for a cloud app is not appropriate. Row `UNDERSTORY-SURFACES-R020.8` bundles all code and lists the on-device functions.

`UNDERSTORY-SURFACES-R010` and its `SURFACE_ORIGIN_REFUSED` rule stay as they are for the three hosted surfaces. The bundled editor follows `UNDERSTORY-SURFACES-R020.1`.

`UNDERSTORY-SURFACES-R001` gets its tab for the editor back when the editor exists.

Open decisions:

Remote push. A push notification needs an Arbora subscription that no row serves. Row `UNDERSTORY-SURFACES-R020.6` therefore posts local notifications while the app runs. They come from the page `review` event and from a poll of `workspace.changeset.list`. A push subscription is a request to Arbora.

Page requests are decided. The package relays `arbora-ide:<event>` and sets `window.arboraIde` with `review.open`, `platform.update` and `connection.update` (`IDE-PACKAGE-R001.4`).

New dependencies. `expo-sqlite`, `expo-local-authentication` and `expo-sharing` enter `package.json` with the owning change; each sits behind one adapter module.
- Seam: running agents and live sessions: `ARBORA-CAPACITY-R755`, `ARBORA-CAPACITY-R756`, `ARBORA-FLEET-R140.8`, `ARBORA-FLEET-R140.9`. Contract: [running-agents-and-sessions.md](contracts/running-agents-and-sessions.md).
- Seam: choice of the reasoning setting: `ARBORA-OPS-R878.1`, `ARBORA-OPS-R930.1`, `ARBORA-OPS-R930.3`. Contract: [reasoning-choice.md](contracts/reasoning-choice.md).
