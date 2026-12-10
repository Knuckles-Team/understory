# UNDERSTORY-DOOR — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

One function, `invoke` in `src/lib/arbora/client.ts`, sends every operation to the door. Typed wrappers in `src/lib/arbora/ops.ts` name the operations. `ArboraError` carries each refusal, and `ErrorBanner` shows it on every screen.

## Technical Context

- **Language/Version**: TypeScript 6 (strict)
- **Primary Dependencies**: React Native `fetch`, expo-crypto
- **Storage**: N/A
- **Testing**: jest with a fake `fetch` and React Native Testing Library
- **Target Platform**: Android now, iOS later
- **Project Type**: mobile app
- **Performance Goals**: one request per screen refresh; 25 s ceiling per call
- **Constraints**: the door is the only data path
- **Scale/Scope**: one person per device

## Constitution Check

- `R-I` The phone shows; arbora decides: pass. `invoke` is the only data path.
- `R-II` Honest states: pass. Every refusal becomes an `ArboraError` the banner shows.
- `R-III` A deployment is build-time configuration: pass. The door URL comes from the build or the person's override.
- `R-IV` Generated native projects stay generated: pass. No native change.

## Project Structure

```
src/lib/arbora/client.ts     existing
src/lib/arbora/ops.ts        existing (unused run and access-check wrappers deleted)
src/components/ui.tsx        existing
tests/client.test.ts         new
tests/ops.test.ts            new
tests/error-banner.test.tsx  new
```

## Phase 0: Research

Unknowns and their resolution are in [research.md](research.md).

## Phase 1: Design

1. **Owner.** understory owns the client; arbora owns the operations and the envelope (ARBORA-HOST-R001.2.3).
2. **Cohesion.** The request, the envelope reading and the error type change together in `client.ts`.
3. **Dependency direction.** Screens import `ops.ts`; `ops.ts` imports `client.ts`; `client.ts` imports the token and settings modules.
4. **Interface depth.** none: `invoke` and the concrete wrappers are the whole surface.
5. **Special cases.** Every failure is one `ArboraError` with a code, whatever its cause.
6. **State.** The client keeps only the last registry digest; no lifecycle.
7. **Environment.** The door URL is configuration (UNDERSTORY-ACCESS-R001.1).

## Phase 2: Task approach

Request shape first, then the envelope, then resilience, then the banner and the effect keys.

## Complexity Tracking

none

## Build contract

`npm run typecheck`, `npm run lint` (zero warnings) and `npm test`.

## Production caller chain

`RunsScreen` (`src/app/(tabs)/runs.tsx:65`) -> `listTasks` (`src/lib/arbora/ops.ts:120`) -> `invoke` (`src/lib/arbora/client.ts:84`) -> `post` (`src/lib/arbora/client.ts:60`) -> `fetch`. The wrappers `getRun`, `runEvents` and `accessCheck` had no caller and are deleted.

## Cross-repo seams

- arbora ARBORA-HOST-R001.2.3: the operation-invoke API; see [contracts/served-operations.md](contracts/served-operations.md).
