# UNDERSTORY-SURFACES — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

The screens live as expo-router routes under `src/app/`. Each reads and changes data through the wrappers in `src/lib/arbora/ops.ts`. Polling runs only in the foreground. Activity compares each pass with a stored baseline and posts local notifications.

## Technical Context

- **Language/Version**: TypeScript 6 (strict)
- **Primary Dependencies**: Expo SDK 58, expo-router, expo-notifications, AsyncStorage, react-native-webview
- **Storage**: device storage for the chat thread, the activity baseline and the surface URLs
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
- arbora-city CITY-PACKAGE-R015: the ground kernel archive; see [contracts/planet-kernel.md](contracts/planet-kernel.md).
- `UNDERSTORY-SURFACES-R030.1` provides the planet link that arbora-city CITY-PERF-R019.7 opens; see [contracts/planet-link.md](contracts/planet-link.md).
