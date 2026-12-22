# UNDERSTORY-SURFACES — Test specification

Governing spec: [spec.md](spec.md).

| Test ID | Requirement | Level | Setup and input | Expected observation | Evidence |
|---|---|---|---|---|---|
| T-001 | UNDERSTORY-SURFACES-R001 | Route | the router with stub screens. | five tab labels; three stacked pathnames. | `tests/session-gate.test.tsx` |
| T-002 | UNDERSTORY-SURFACES-R002 | Screen | mocked task wrappers, fake clock. | the list, a second read at 15 s, the opened task, the banner. | `tests/runs.test.tsx` |
| T-003 | UNDERSTORY-SURFACES-R003 | Screen | running then completed task, fake clock. | output shown; no read after terminal; cancel after confirmation. | `tests/task-detail.test.tsx` |
| T-004 | UNDERSTORY-SURFACES-R004 | Screen | a pending and an own elevation. | the digest in the dialog and the call; revoke after confirmation. | `tests/approvals.test.tsx` |
| T-005 | UNDERSTORY-SURFACES-R005 | Screen | empty, out-of-range and valid forms. | reasons without calls; the receipt digest. | `tests/elevation.test.tsx` |
| T-006 | UNDERSTORY-SURFACES-R006 | Screen | a sent message, fake clock; a stored thread. | the reply after 4 s; the thread cleared after confirmation. | `tests/chat.test.tsx` |
| T-007 | UNDERSTORY-SURFACES-R007 | Screen | a status change; a refused read. | a feed item and a notification; the banner and no baseline. | `tests/activity.test.tsx` |
| T-008 | UNDERSTORY-SURFACES-R008 | Screen | a saved city URL. | the web view loads it. | `tests/city.test.tsx` |
| T-009 | UNDERSTORY-SURFACES-R009 | Screen | a session and a reachable door. | identity, digest, override and confirmed sign-out. | `tests/settings.test.tsx` |
| T-010 | UNDERSTORY-SURFACES-R010 | Screen | a URL on another origin. | `SURFACE_ORIGIN_REFUSED`, no web view. | planned in `tests/city.test.tsx` |
| T-011 | UNDERSTORY-SURFACES-R011 | Screen | a pending approval item and a reason. | `approvals.decide` with the shown digest and a key. | planned in `tests/approvals.test.tsx` |
| T-030 | UNDERSTORY-SURFACES-R030.1 | Unit | when the system or the City tab opens a planet link. | a valid link opens the screen. A link with `token`, a repeated `world`, a latitude of 91 or 65 characters gives `PLANET_LINK_INVALID`. Each refusal lands on the start screen with the message and the code. The screen and the log hold no link text. | planned in `tests/planet-link.test.ts` |
| T-031 | UNDERSTORY-SURFACES-R030.2 | Unit | when a planet link arrives without a session. | a link before the sign-in opens the planet after it. After 11 minutes or a sign-out Runs opens. The device storage never holds the link. | planned in `tests/planet-link.test.ts` |
| T-032 | UNDERSTORY-SURFACES-R030.3 | Unit | when a person without the app presses the button in the browser. | the page holds the four parts. Its install link leads to a section that the README has. It names no store without a listing. It holds no script, no parameter and no host outside the public project site and the public repository. | planned in `tests/planet-page.test.ts` |
| T-033 | UNDERSTORY-SURFACES-R030.4 | Unit | when the planet screen is open. | 2500 entries come in three pages without a gap. A repeated entry counts once. A wrong digest gives `PLANET_DIGEST_MISMATCH` and the brick is read once more. A new `world_revision` starts again at 0. The packed struct has at most 96 bytes. An entry of an unknown kind stops at its sequence, and no later entry applies. No write operation is called. | planned in `tests/planet-reader.test.ts` |
| T-034 | UNDERSTORY-SURFACES-R030.5 | Screen | when the reader has the policy and the first bricks. | 5368709119 reported bytes, no compute queue and an unreadable value each give `PLANET_DEVICE_UNSUPPORTED` with no planet call. 5368709120 bytes pass. An unknown recipe gives `PLANET_RECIPE_UNSUPPORTED`. A changed archive fails the build with `PLANET_KERNEL_DIGEST`. A heat warning halves the plant distance. | planned in `tests/planet-view.test.tsx` |
| T-035 | UNDERSTORY-SURFACES-R030.6 | Screen | when the state of the planet screen changes. | each of the six states shows its text and the way back. A lost connection keeps the picture and shows its age; `NOT_FOUND` has one text and removes the picture, also after a live picture. A first load without a connection stays in loading. An unknown entry shows the update text. No state shows an empty planet for a refusal. | planned in `tests/planet-screen.test.tsx` |
| T-036 | UNDERSTORY-SURFACES-R030.7 | Screen | when the app starts. | no call and no frame come 1 s after the app leaves the front. Closing the screen releases the view. The ring of a session holds no world and no place, and entry 201 replaces the first. | planned in `tests/planet-screen.test.tsx` |
| T-037 | UNDERSTORY-SURFACES-R030.8 | Device | when the device suite runs. | the height under the camera differs from the kernel by at most one eighth of a cell. The p95 frame time over 60 s is at most 33.3 ms. The greatest memory of the view is at most 700 MiB. The two budgets and the two waits count on a real phone only. | planned in `e2e/planet.device.ts` |

## Negative and boundary cases

The rows above cover a refused list, a refused Activity read and an invalid elevation form. They also cover an unconfirmed cancel, approval and sign-out, and a run without a task id.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| UNDERSTORY-SURFACES-R001 | n/a: no input. | n/a: routes are local. | n/a: render only. | n/a: render only. | n/a: render only. | n/a: no wait. | n/a: the session gate owns it. | n/a: no stored state. |
| UNDERSTORY-SURFACES-R002 | n/a: the prompt is free text. | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | UNDERSTORY-SURFACES-R002 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R003 | n/a: the id comes from the route. | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | UNDERSTORY-SURFACES-R003 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R004 | n/a: the digest comes from the door. | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | UNDERSTORY-SURFACES-R004 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | n/a: one submit at a time. | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | UNDERSTORY-SURFACES-R005 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R006 | n/a: the prompt is free text. | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 | UNDERSTORY-SURFACES-R006 |
| UNDERSTORY-SURFACES-R007 | n/a: no input. | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 | UNDERSTORY-SURFACES-R007 |
| UNDERSTORY-SURFACES-R008 | UNDERSTORY-SURFACES-R010 | n/a: local storage. | n/a: one save at a time. | n/a: one write. | n/a: a save overwrites. | n/a: no wait. | UNDERSTORY-SURFACES-R010 | UNDERSTORY-SURFACES-R008 |
| UNDERSTORY-SURFACES-R009 | n/a: the override is free text. | UNDERSTORY-SURFACES-R009 | n/a: one test at a time. | UNDERSTORY-SURFACES-R009 | UNDERSTORY-SURFACES-R009 | UNDERSTORY-SURFACES-R009 | UNDERSTORY-SURFACES-R009 | n/a: same storage key. |
| UNDERSTORY-SURFACES-R010 | UNDERSTORY-SURFACES-R010 | n/a: compares two strings. | n/a: one save at a time. | n/a: no effect. | n/a: no effect. | n/a: no wait. | UNDERSTORY-SURFACES-R010 | UNDERSTORY-SURFACES-R010 |
| UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | UNDERSTORY-SURFACES-R011 | n/a: no stored state. |
| UNDERSTORY-SURFACES-R030.1 | UNDERSTORY-SURFACES-R030.1 (a further parameter refuses). | n/a: the parser needs nothing else. | n/a: the newest link wins. | n/a: a link is accepted or refused whole. | n/a: the same link opens the same place. | UNDERSTORY-SURFACES-R030.1 (64 characters for each id). | UNDERSTORY-SURFACES-R030.1 (a token in a link is never read). | n/a: no stored state. |
| UNDERSTORY-SURFACES-R030.2 | n/a: the link is already parsed. | UNDERSTORY-SURFACES-R030.2 (a lost app drops the link). | UNDERSTORY-SURFACES-R030.2 (a newer link replaces the older one). | n/a: one value in memory. | n/a: the link is taken once. | UNDERSTORY-SURFACES-R030.2 (10 minutes). | UNDERSTORY-SURFACES-R030.2 (a sign-out drops the link). | n/a: no stored state. |
| UNDERSTORY-SURFACES-R030.3 | n/a: the page takes no input. | n/a: a static page. | n/a: a static page. | n/a: a static page. | n/a: a static page. | n/a: a static page. | n/a: a public page. | n/a: a static page. |
| UNDERSTORY-SURFACES-R030.4 | UNDERSTORY-SURFACES-R030.4 (a wrong digest refuses, and an unknown entry stops the reading). | UNDERSTORY-SURFACES-R030.6 (a missing operation has its own text). | UNDERSTORY-SURFACES-R030.4 (a new world revision starts again). | UNDERSTORY-SURFACES-R030.4 (a gap is read again from the last sequence). | UNDERSTORY-SURFACES-R030.4 (a repeated sequence counts once). | UNDERSTORY-SURFACES-R030.4 (4 calls at once, 24 MiB of entries and 64 MiB of paths and grids). | UNDERSTORY-SURFACES-R030.6 (NOT_FOUND has one text). | n/a: no stored state. |
| UNDERSTORY-SURFACES-R030.5 | UNDERSTORY-SURFACES-R030.5 (an unknown recipe refuses). | UNDERSTORY-SURFACES-R030.5 (a phone without a compute queue or with an unreadable value refuses). | n/a: one view draws at a time. | UNDERSTORY-SURFACES-R030.5 (a lost GPU device rebuilds from the reader). | n/a: a frame is drawn again. | UNDERSTORY-SURFACES-R030.5 (33.3 ms and 700 MiB). | n/a: the view gets data and no token. | UNDERSTORY-SURFACES-R030.5 (the lock file names one kernel version). |
| UNDERSTORY-SURFACES-R030.6 | n/a: the state comes from the reader. | UNDERSTORY-SURFACES-R030.6 (a missing operation has its own text). | n/a: one state at a time. | UNDERSTORY-SURFACES-R030.6 (stale keeps the last picture). | UNDERSTORY-SURFACES-R030.6 (the waits grow to 30 s). | UNDERSTORY-SURFACES-R030.6 (the age of the picture shows). | UNDERSTORY-SURFACES-R030.6 (NOT_FOUND has one text). | n/a: no stored state. |
| UNDERSTORY-SURFACES-R030.7 | n/a: wiring takes no input. | n/a: a build without the module fails. | UNDERSTORY-SURFACES-R030.7 (leaving the front stops all reads). | UNDERSTORY-SURFACES-R030.7 (closing frees the memory). | n/a: a new start wires again. | UNDERSTORY-SURFACES-R030.7 (1 s). | UNDERSTORY-SURFACES-R030.7 (the log holds no world and no place). | n/a: no stored state. |
| UNDERSTORY-SURFACES-R030.8 | n/a: fixed inputs. | n/a: the suite brings its own world. | n/a: one phone runs one case. | n/a: a failed check fails the suite. | n/a: a rerun reads the same world. | UNDERSTORY-SURFACES-R030.8 (6 s and 20 s). | n/a: the setup writes with a test identity, and the app only reads. | n/a: no stored state. |
| UNDERSTORY-SURFACES-R040 | UNDERSTORY-SURFACES-R040 | UNDERSTORY-SURFACES-R040 | UNDERSTORY-SURFACES-R040 | n/a: the row writes nothing. | n/a: a read is repeated as the list is. | n/a: the list read owns the time limit. | UNDERSTORY-SURFACES-R040 | n/a: the client stores nothing. |
| UNDERSTORY-SURFACES-R041 | UNDERSTORY-SURFACES-R041 | UNDERSTORY-SURFACES-R041 | UNDERSTORY-SURFACES-R041 | UNDERSTORY-SURFACES-R041 | UNDERSTORY-SURFACES-R041 | n/a: the shared client owns the time limit. | UNDERSTORY-SURFACES-R041 | n/a: the client stores nothing. |
| UNDERSTORY-SURFACES-R042 | n/a: the row takes no input. | UNDERSTORY-SURFACES-R042 | UNDERSTORY-SURFACES-R042 | n/a: the row writes nothing. | n/a: one read at each sign-in. | n/a: the shared client owns the time limit. | UNDERSTORY-SURFACES-R042 | n/a: the client stores nothing. |

## Quality and release proof

`npm run typecheck`, `npm run lint` and `npm test` on the change. The served proof is the quickstart Runs check on a device after the arbora fix is deployed.

## Row test entries

- `UNDERSTORY-SURFACES-R040`: `tests/approvals.test.tsx::a request nobody can approve shows the served notice` (planned) proves the Outcome.
  - Fixture: `approvals.list` answers one item with `approver_gap` and one without.
  - Asserts: the first item shows the served sentence unchanged and the way to fix it. It stands before the other item. The second item shows no notice. After a read without the gap the notice is gone.
  - Negative: a gap that does not fit the schema shows no notice and keeps the item. A request of somebody else shows no params and no decision.
- `UNDERSTORY-SURFACES-R041`: `tests/owner-approvers.test.tsx::the owner is asked once and only the answer is sent` (planned) proves the Outcome.
  - Fixture: a door double that answers `unasked` with three groups, and then the four refusals in turn.
  - Asserts: the question and the three sentences are shown as served with nothing selected. Accept asks for the second factor and sends one call with the shown digest. After `accepted` the question does not come back. Closing it sends no call, and it comes back at the next sign-in.
  - Negative: IDENTITY_OWNER_LIST_CHANGED loads the new list and sends nothing until a new answer. IDENTITY_OWNER_REAUTH_REQUIRED asks for the second factor again. IDENTITY_OWNER_CHOICE_ANSWERED and IDENTITY_OWNER_NOT_SOLE end the question with the served message. A refused read shows no question.
- `UNDERSTORY-SURFACES-R042`: `tests/sign-in-notices.test.tsx::served notices show after sign-in and link to the request` (planned) proves the Outcome.
  - Fixture: a door double with both notices, then with neither.
  - Asserts: both sentences show unchanged above the first page. The second links to its request. Closed, it comes back at the next sign-in. The first has no way to close it. With neither served nothing shows.
  - Negative: a refused read shows no notice and the client works as before.
