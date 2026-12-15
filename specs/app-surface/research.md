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
- Caller: `decideApproval` (`src/lib/arbora/ops.ts:128`) is the R011 decide path the session confirmation card reuses.
- Cross-repo row: ARBORA-OPS-R993 and its children serve the computer-use session surface the Session screens remote. They ride branch oc/voice-screen-specs, unmerged. The seam contract lands when the sibling rows land on the default branch.
- Cross-repo seam: R013's audio-to-text step is the session's realtime model binding on the desktop host (arbora ARBORA-OPS-R993.4, sibling branch). The modality seam of arbora's R899 family normalizes an audio part to its transcript.

## Assumptions

- A-1: Graph-backed operations work on the deployment. Status: decided D-1. Decision: the arbora event-loop defect is an external blocker. The arbora lane owns it. The app shows the refusal and adds no workaround.
- A-2: Push delivery needs a served subscription. Status: decided D-2. Decision: the app posts local notifications only while it runs.
- A-3: Operation results have no published client type. Status: decided D-3. Decision: the wrappers read results tolerantly and the raw value stays visible.
- A-4: The elevation operations are typed in the arbora schema. Status: resolved-by-fact ARBORA-IDENTITY-R001.1. Decision: the app sends the documented params.
- A-5: The session surface ships on an arbora branch and not on the default branch yet. Status: decided D-4. Decision: the rows spec the client behaviour against the served surface. They name the sibling rows in this section only, never in a `Depends:` clause.
- A-6: The held utterance reaches the session as one audio part of the task submit. Status: decided D-5. Decision: transcription is the session's realtime model binding on the desktop host, never an on-device model.

## Gap sweep

- crud: UNDERSTORY-SURFACES-R005
- consumers: UNDERSTORY-SURFACES-R001
- config: UNDERSTORY-SURFACES-R009
- docs: UNDERSTORY-SURFACES-R009
- observability: UNDERSTORY-SURFACES-R007
- security-privacy: UNDERSTORY-SURFACES-R010
- performance: UNDERSTORY-SURFACES-R002, UNDERSTORY-SURFACES-R012
- deploy: n/a: the screens ship inside the app build
- non-goals: UNDERSTORY-SURFACES-R011, UNDERSTORY-SURFACES-R015 (self-drive is a later phase)

## Contradictions

- same-repo: none found against the rows of this repository
- cross-repo-index: none found against ARBORA-OPS-R918.3 and ARBORA-IDENTITY-R001.1. The ARBORA-OPS-R993 seam rides an unmerged branch, carries no index entry and is named in Grounding only
- constitution: C-1 Activity turned a refused read into an empty list, against `R-II`. Resolution: resolved UNDERSTORY-SURFACES-R007
- ecosystem-boundaries: C-2 hosted surfaces accept any origin, which lets a page load data outside the door. Resolution: resolved UNDERSTORY-SURFACES-R010

## Alternatives

- Work around the arbora defect by calling the engine directly. Rejected: the boundaries route every client through arbora.
- Compute an activity stream from polling forever. Rejected: a served stream is the owner's job; it is requested as an arbora row.
- Keep the any-origin surface URLs. Rejected: a surface must reach data through the door.
- Transcribe the held utterance on the device. Rejected: an on-device model is a new dependency and a second voice path. The session's realtime binding already serves the role (A-6).
- Stream the session's screen frames to the phone. Rejected: frames never pass the door; the watch view shows status, mode, task and actions (R012).

## Decisions

- D-1: The arbora event-loop defect is an external blocker; the app fails closed.
- D-2: Local notifications only until arbora serves a push subscription.
- D-3: Tolerant result reading until arbora publishes typed results.
- D-4: The session rows spec the client against the served surface. They name the sibling rows in research only until those rows land on the default branch.
- D-5: The held utterance rides as one audio part of the task submit; transcription is the session's realtime binding.

## Review

- Author: the understory lane agent
- Reviewer: an independent review agent, 2026-12-10
- R-1 Decline calls `access.elevation.revoke`; the row did not say so. Closed by: UNDERSTORY-SURFACES-R004
- R-2 The approvals queue also needs `approvals.list`, served under another arbora row. Closed by: UNDERSTORY-SURFACES-R011
- R-3 The session surfaces ride an arbora family that is not on the default branch yet. Closed by: UNDERSTORY-SURFACES-R012
