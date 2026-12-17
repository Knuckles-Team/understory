# UNDERSTORY-SURFACES — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

- [ ] T001 [US1] UNDERSTORY-SURFACES-R001 Add the Code tab to the tab list and rename the bound test to `offers the six tabs in order` with the label Code.
- [x] T002 [US1] UNDERSTORY-SURFACES-R002 Prove the runs list, its poll, a started run and a refusal.
- [x] T003 [US1] UNDERSTORY-SURFACES-R003 Prove the task poll and the confirmed cancel.
- [x] T004 [US2] UNDERSTORY-SURFACES-R004 Prove approval with the shown digest and the confirmed revoke.
- [x] T005 [US2] UNDERSTORY-SURFACES-R005 Prove the elevation form checks and the digest receipt.
- [x] T006 [US3] UNDERSTORY-SURFACES-R006 Prove the chat send, poll and confirmed clear.
- [x] T007 [US3] UNDERSTORY-SURFACES-R007 Surface Activity refusals and prove the baseline and notification.
- [x] T008 [US4] UNDERSTORY-SURFACES-R008 Prove the saved surface URL.
- [x] T009 [US4] UNDERSTORY-SURFACES-R009 Prove the identity, the connection test, the door override and sign-out.
- [ ] T010 [US4] UNDERSTORY-SURFACES-R010 Refuse surface URLs off the door origin and block off-origin navigation.
- [ ] T011 [US2] UNDERSTORY-SURFACES-R011 Add the approvals queue with `approvals.list` and `approvals.decide`.
- [ ] T012 [US5] UNDERSTORY-SURFACES-R020.1 Add the Code tab, the bundled web view and the vendor step, bound to `tests/ide-route.test.tsx::the Code tab loads only the bundled embed and blocks other origins`.
- [ ] T013 [US5] UNDERSTORY-SURFACES-R020.2 Add IdeTransport and the channel relay, bound to `tests/ide-bridge.test.ts::the bridge relays listed operations and channels and never exposes a token`.
- [ ] T014 [US5] UNDERSTORY-SURFACES-R020.3 Add the shell bridge and its native capabilities, bound to `tests/ide-shell.test.tsx::each shell capability works natively or answers absent`.
- [ ] T015 [US5] UNDERSTORY-SURFACES-R020.4 Add the safe-area, keyboard and split-view behaviour to the Code screen, bound to `tests/ide-layout.test.tsx::the view follows safe areas, keyboard height and window width without a reload`.
- [ ] T016 [US5] UNDERSTORY-SURFACES-R020.5 Add the offline rejection in the bridge and the conflict sheet, bound to `tests/ide-offline.test.ts::offline edits queue durably and a conflict opens the sheet without overwriting`.
- [ ] T017 [US5] UNDERSTORY-SURFACES-R020.6 Add the review notification, the draft poll and the deep link, bound to `tests/ide-review-link.test.tsx::a review event or a polled draft posts one notification and its link opens the hunk`.
- [ ] T018 [US5] UNDERSTORY-SURFACES-R020.7 Add the terminal biometric gate and the key row, bound to `tests/ide-terminal.test.tsx::the terminal opens only after biometric confirmation and the key row sends sticky modifiers`.
- [ ] T019 [US5] UNDERSTORY-SURFACES-R020.8 Add the store compliance check and the review notes, bound to `tests/store-compliance.test.ts::the web view loads bundled code only and no code update path exists`.
- [ ] T020 [US5] UNDERSTORY-SURFACES-R020.9 Add the accessibility behaviour of the native parts, bound to `tests/ide-a11y.test.tsx::native IDE controls have names, roles, 44 point targets and scale to 200 percent text`.
- [ ] T021 [US5] UNDERSTORY-SURFACES-R020.10 Add the device acceptance journey, bound to `e2e/ide-device.test.ts::the Code journey passes with every refusal shown on each device target`.
