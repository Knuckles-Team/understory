# UNDERSTORY-SURFACES — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The screens live as expo-router routes under `src/app/`. Each reads and changes data through the wrappers in `src/lib/arbora/ops.ts`. Polling runs only in the foreground. Activity compares each pass with a stored baseline and posts local notifications.

## Technical Context

- **Language/Version**: TypeScript 6 (strict)
- **Primary Dependencies**: Expo SDK 58, expo-router, expo-notifications, AsyncStorage, react-native-webview; planned for the Code tab: `expo-sqlite`, `expo-local-authentication`, `expo-sharing`
- **Storage**: device storage for the chat thread, the activity baseline and the surface URLs; a native database for the Code tab offline queue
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
- `R-IV` Generated native projects stay generated: pass. No native change.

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

## Phase 2: Task approach

Navigation first, then each screen in tab order, then the planned origin check and approvals queue.

## Complexity Tracking

none

## Build contract

`npm run typecheck`, `npm run lint` (zero warnings) and `npm test`.

## Production caller chain

`TabsLayout` (`src/app/(tabs)/_layout.tsx:15`) -> `RunsScreen` (`src/app/(tabs)/runs.tsx:65`) -> `listTasks` (`src/lib/arbora/ops.ts:120`) -> `invoke` (`src/lib/arbora/client.ts:84`). The Activity catch that turned a refusal into an empty list is deleted.

## Cross-repo seams

- arbora ARBORA-OPS-R918.3: `approvals.decide`; see [contracts/approvals.md](contracts/approvals.md).
- arbora-ide embed: `IDE-PACKAGE-R001.4`, `IDE-PACKAGE-R001.6`, `IDE-PACKAGE-R002.1`, `IDE-PACKAGE-R002.2`, `IDE-PACKAGE-R002.4`, `IDE-PACKAGE-R003.3`, `IDE-PACKAGE-R003.4`, `IDE-EDITOR-R003.1`, `IDE-EDITOR-R005.1` to `IDE-EDITOR-R005.5`, `IDE-EDITOR-R006.1`, `IDE-EDITOR-R006.2`, `IDE-EDITOR-R007.1` and `IDE-PROOF-R001.6` provide the bundle, the host object, the touch and offline behaviour and the parity journey for rows `UNDERSTORY-SURFACES-R020.1` to `UNDERSTORY-SURFACES-R020.10`; see [contracts/ide-embed.md](contracts/ide-embed.md). The transport rides on `UNDERSTORY-DOOR-R001`.

## Native IDE on the phone (UNDERSTORY-SURFACES-R020)

Stage S3 of the native IDE program. The Code tab hosts the editor in `react-native-webview`. The app is the shell: it holds the credentials, the durable store, the key row, the biometric check and the notifications. The page is a bundled build artifact.

- Dependency rule. The ecosystem boundaries table lets understory depend only on the Arbora served-operation HTTP contract. The editor is therefore a vendored build artifact fetched at build with an integrity check, never an npm dependency in `package.json`.
- A phone is never a location. Every workspace runs at a workspace host, and the phone is only a client.
- Web storage on a phone web view may be evicted. The shell supplies a durable native database, and the editor queues offline edits there.
- Store rules. The app downloads and runs no code that changes features, and a thin client for a cloud app is not appropriate. Row `UNDERSTORY-SURFACES-R020.8` bundles all code and lists the on-device functions.
- `UNDERSTORY-SURFACES-R010` and its `SURFACE_ORIGIN_REFUSED` rule stay as they are for the three hosted surfaces. The bundled editor follows `UNDERSTORY-SURFACES-R020.1`.
- `UNDERSTORY-SURFACES-R001` changes from five tabs to six, with Code last.

Open decisions:

- Boundaries table. The text of the ecosystem boundaries table must be amended to allow vendored embed artifacts for understory. The orchestrator edits that table. Until then the dependency column reads as the Arbora contract only, and this spec relies on the artifact not being a dependency.
- Remote push. A push notification needs an Arbora subscription that no row serves. Row `UNDERSTORY-SURFACES-R020.6` therefore posts local notifications from the page `review` event while the app runs. A served list of pending drafts and a push subscription are requests to Arbora.
- Page requests. `review.open` and the `review` event are not yet in the `IDE-EDITOR` rows. The arbora-ide owner adds them, or `UNDERSTORY-SURFACES-R020.6` changes.
- New dependencies. `expo-sqlite`, `expo-local-authentication` and `expo-sharing` enter `package.json` with the owning change; each sits behind one adapter module.
