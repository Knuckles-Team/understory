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

## Assumptions

- A-1: Graph-backed operations work on the deployment. Status: decided D-1. Decision: the arbora event-loop defect is an external blocker. The arbora lane owns it. The app shows the refusal and adds no workaround.
- A-2: Push delivery needs a served subscription. Status: decided D-2. Decision: the app posts local notifications only while it runs.
- A-3: Operation results have no published client type. Status: decided D-3. Decision: the wrappers read results tolerantly and the raw value stays visible.
- A-4: The elevation operations are typed in the arbora schema. Status: resolved-by-fact ARBORA-IDENTITY-R001.1. Decision: the app sends the documented params.
- A-5: The phone needs a write path to the planet. Status: decided D-4. Decision: no. The view is read only.
- A-6: The city release offers the kernel as source. Status: resolved-by-fact CITY-PACKAGE-R015. Decision: the build fetches it by version and digest.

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
- cross-repo-index: none found against ARBORA-OPS-R918.3 and ARBORA-IDENTITY-R001.1
- constitution: C-1 Activity turned a refused read into an empty list, against `R-II`. Resolution: resolved UNDERSTORY-SURFACES-R007
- ecosystem-boundaries: C-2 hosted surfaces accept any origin, which lets a page load data outside the door. Resolution: resolved UNDERSTORY-SURFACES-R010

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

## Review

- Author: the understory lane agent
- Reviewer: an independent review agent, 2026-12-10
- R-1 Decline calls `access.elevation.revoke`; the row did not say so. Closed by: UNDERSTORY-SURFACES-R004
- R-2 The approvals queue also needs `approvals.list`, served under another arbora row. Closed by: UNDERSTORY-SURFACES-R011
