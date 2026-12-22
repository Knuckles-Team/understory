# UNDERSTORY-SURFACES — Research

## Grounding

- Entry point: `src/app/(tabs)/_layout.tsx:13` declares the tabs.
- Caller: `src/app/(tabs)/runs.tsx:76` lists tasks.
- Caller: `src/app/(tabs)/activity.tsx:40` polls tasks and elevations.
- Caller: `src/app/(tabs)/approvals.tsx:134` approves with the digest.
- Data store: device storage, for example the chat thread key at `src/app/(tabs)/chat.tsx:17` and the activity baseline key at `src/app/(tabs)/activity.tsx:13`.
- Contract: `contracts/approvals.md:1`.
- Existing row: UNDERSTORY-DOOR-R001 is the call path for every screen.
- Cross-repo row: ARBORA-OPS-R918.3 serves `approvals.decide`.
- Planet link: `app.json` declares the scheme `understory`, and `src/app/_layout.tsx:45` sends every new session to Runs.
- Planet link: `src/lib/settings.ts:71` blocks foreign surfaces, so the City tab needs one exception for the scheme of the app.
- Planet view: the JavaScript engine of the app does not run WebAssembly, so the kernel is linked as native code.
- IDE entry: the tab list is `src/app/(tabs)/_layout.tsx:7`; the web view precedent is `src/app/(tabs)/city.tsx:16` and `checkSurfaceUrl` at `src/lib/settings.ts:71`.
- IDE call path: the door client `invoke` at `src/lib/arbora/client.ts:84` and the token store at `src/lib/auth/tokens.ts:102` serve `UNDERSTORY-SURFACES-R020.2`.
- IDE notifications: `notify` at `src/lib/notify.ts:49` serves `UNDERSTORY-SURFACES-R020.6`.
- IDE contract: `contracts/ide-embed.md:1`, naming `IDE-PACKAGE-R001.4` and the other provider rows. `git grep -n 'UNDERSTORY-SURFACES-R020'` over all local and remote branches found no use before this change; R012 to R015 belong to another branch.
- IDE state: the app keeps no editor state of its own; the offline lifecycle belongs to `IDE-EDITOR-R006`.

## Assumptions

- A-1: Graph-backed operations work on the deployment. Status: decided D-1. Decision: the arbora event-loop defect is an external blocker. The arbora lane owns it. The app shows the refusal and adds no workaround.
- A-2: Push delivery needs a served subscription. Status: decided D-2. Decision: the app posts local notifications only while it runs.
- A-3: Operation results have no published client type. Status: decided D-3. Decision: the wrappers read results tolerantly and the raw value stays visible.
- A-4: The elevation operations are typed in the arbora schema. Status: resolved-by-fact ARBORA-IDENTITY-R001.1. Decision: the app sends the documented params.
- A-5: The phone needs a write path to the planet. Status: decided D-4. Decision: no. The view is read only.
- A-6: The city release offers the kernel as source. Status: resolved-by-fact CITY-PACKAGE-R015. Decision: the build fetches it by version and digest.
- A-5: Web storage on a phone web view may be evicted. Status: decided D-4. Decision: the shell supplies a native database, and the page never relies on web storage for offline edits. To check against the platform documentation before delivery.
- A-6: The store rules forbid downloaded code that changes features and thin clients for cloud apps. Status: decided D-5. Decision: `UNDERSTORY-SURFACES-R020.8` bundles all code and requires on-device functions. To check against the current guidelines before the first submission.
- A-7: The ecosystem boundaries table allows only the Arbora HTTP contract for understory. Status: decided D-6. Decision: the editor is a vendored build artifact, not a dependency; the orchestrator amends the table text.
- A-8: A phone web view can run the bundled editor with platform editing features. Status: decided D-7. Decision: the editor core uses native selection and editing on phones; the device journey of `UNDERSTORY-SURFACES-R020.10` proves it.

## Gap sweep

- crud: UNDERSTORY-SURFACES-R005
- consumers: UNDERSTORY-SURFACES-R001
- config: UNDERSTORY-SURFACES-R009
- docs: UNDERSTORY-SURFACES-R009
- observability: UNDERSTORY-SURFACES-R007
- security-privacy: UNDERSTORY-SURFACES-R010 and UNDERSTORY-SURFACES-R030.1
- performance: UNDERSTORY-SURFACES-R002 and UNDERSTORY-SURFACES-R030.8
- deploy: n/a: the screens ship inside the app build
- non-goals: UNDERSTORY-SURFACES-R011

## Contradictions

- same-repo: none found against the rows of this repository
- cross-repo-index: none found against ARBORA-OPS-R918.3 and ARBORA-IDENTITY-R001.1; the IDE rows are named in `contracts/ide-embed.md`
- constitution: C-1 Activity turned a refused read into an empty list, against `R-II`. Resolution: resolved UNDERSTORY-SURFACES-R007
- ecosystem-boundaries: C-2 hosted surfaces accept any origin, which lets a page load data outside the door. Resolution: resolved UNDERSTORY-SURFACES-R010
- C-3: `UNDERSTORY-SURFACES-R001` said five tabs, and the Code tab makes six. Resolution: resolved UNDERSTORY-SURFACES-R001
- C-4: `UNDERSTORY-SURFACES-R010` read as a rule for every web view, and the bundled editor loads local files. Resolution: resolved UNDERSTORY-SURFACES-R010
- C-5: The boundaries table lists the Arbora HTTP contract as the only dependency. The editor bundle is an artifact from another repository. Resolution: decided D-6.
- C-6: A review push notification needs a subscription that no Arbora row serves, against D-2. Resolution: decided D-8.

## Alternatives

- Work around the arbora defect by calling the engine directly. Rejected: the boundaries route every client through arbora.
- Compute an activity stream from polling forever. Rejected: a served stream is the owner's job; it is requested as an arbora row.
- Keep the any-origin surface URLs. Rejected: a surface must reach data through the door.
- Planet: show the browser game in a web view. Rejected: the browser gives no planet on a phone, because its memory and heat limits are too low there.
- Planet: send the session with the link. Rejected: a link lands in histories and logs.
- Planet: write the ground rules again for the phone. Rejected: two rule sets drift, and the pit then lies at another place.
- Planet: verified web links. Rejected: they need files on the root of a deployment host, and a build knows no public host.
- Planet: stream a picture from a server. Rejected: it needs a GPU server for each person.

## Decisions

- D-1: The arbora event-loop defect is an external blocker; the app fails closed.
- D-2: Local notifications only until arbora serves a push subscription.
- D-3: Tolerant result reading until arbora publishes typed results.
- D-4: The planet view is read only. The log has one writer, and the phone is a place to look.
- D-5: The app refuses a phone that reports less than 5 GiB of memory or has no compute queue. Phones sold with 6 GB pass. It says so before it reads planet data.
- D-4: The durable store is a native database in the private directory, excluded from backup.
- D-5: All editor code is bundled; the app enables no code update and runs no extension code.
- D-6: The editor bundle is a vendored build artifact with an integrity check. The city kit is the same in the other interfaces.
- D-7: The editor keeps the platform's selection and editing features on phones.
- D-8: Local notifications from the page `review` event and the `workspace.changeset.list` poll stand in for push until Arbora serves a subscription.
- D-9: Superseded by the package. Events leave the page as `arbora-ide:<event>` and the app sends actions through `window.arboraIde.dispatch`.
- Keep the editor as an npm dependency. Rejected: the boundaries table lets understory depend only on the Arbora HTTP contract.
- Load the editor from a remote origin on each start. Rejected: the store rules forbid downloaded code that changes features. An offline phone cannot open it.
- Store offline edits in web storage. Rejected: a phone web view may evict it.
- Pass a token to the page so it opens its own sockets. Rejected: a page script can leak it. The app holds every credential.
- Use a thin web view of a hosted workbench. Rejected: the store rules call a thin client for a cloud app inappropriate.

## Review

- Author: the understory lane agent
- Reviewer: an independent review agent, 2026-12-10
- R-1 Decline calls `access.elevation.revoke`; the row did not say so. Closed by: UNDERSTORY-SURFACES-R004
- R-2 The approvals queue also needs `approvals.list`, served under another arbora row. Closed by: UNDERSTORY-SURFACES-R011
- Rows R020 to R020.10: Author: spec-ide author agent (understory). Reviewer: reviewer-understory-ide.
- R-3: R020.1 and the contract set `platform` to `mobile`, but the package type has `kind` `phone` and an object shape. Closed by: UNDERSTORY-SURFACES-R020.1
- R-4: The contract made the page raise `arbora-ide:confirm`. The package contract says the host resolves every plan before the page sees a result. Closed by: UNDERSTORY-SURFACES-R020.2
- R-5: The contract described `durableStore` and `biometric.confirm` with other shapes than the package `ShellBridge`. Closed by: UNDERSTORY-SURFACES-R020.3
- R-6: R020.2 skipped the `workspace.channel.open` ticket and the route `/api/v1/workspaces/{id}/channel/{kind}`, and named a 25 s limit against the 5 s transport limit. Closed by: UNDERSTORY-SURFACES-R020.2
- R-7: R020.1 checked the tarball integrity only. The boundaries rule needs a digest check. The operation list was not unpacked. Closed by: UNDERSTORY-SURFACES-R020.1
- R-8: R020.5 had the app push a `connection` state to the page, but `connection` is a page event and no host input exists. Closed by: UNDERSTORY-SURFACES-R020.5
- R-9: R020.6 relied on a page event that fires only while the editor is open and ignored `workspace.changeset.list`. Closed by: UNDERSTORY-SURFACES-R020.6
- R-10: R001 changed to six tabs, but task T001 stayed done and the existing test still says five tabs. Closed by: UNDERSTORY-SURFACES-R001
- R-11: R020.7 listed no refusal path for a device with no biometric or passcode, though the matrix cell named one. Closed by: UNDERSTORY-SURFACES-R020.7
- R-12: The plan listed the boundaries table edit as open, but it is made. Closed by: decided D-6
- R-13: `review`, `detach` and `dispatch` have no defined path out of or into the embed page. Closed by: decided D-9
- R-14: The contract and R020.2 resolved plans in the app, but the package returns the `PlanPreview` and raises `confirm`. Closed by: UNDERSTORY-SURFACES-R020.2
- R-15: Nothing sent `platform.update` or `connection.update`. Closed by: UNDERSTORY-SURFACES-R020.7 (`platform.update`), UNDERSTORY-SURFACES-R020.5 (`connection.update`)
- R-16: R020.1 platform kind check against the package `phone` kind. Closed by: UNDERSTORY-SURFACES-R020.1
- R-17: wording pass: long sentences, one modal hedge and two term clusters rewritten. Meaning unchanged. Closed by: wording pass of UNDERSTORY-SURFACES-R020
