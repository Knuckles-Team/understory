# UNDERSTORY-ACCESS — Implementation tasks

Governing spec: [spec.md](spec.md). Design: [plan.md](plan.md). Rows: [requirements.md](requirements.md).

- [x] T001 [US1] UNDERSTORY-ACCESS-R001.1 Read the deployment from the build environment in `app.config.js`.
- [x] T002 [US1] UNDERSTORY-ACCESS-R001.2 Validate the deployment in `src/lib/config.ts` and show the problem in the root layout.
- [x] T003 [US1] UNDERSTORY-ACCESS-R001.3 Replace the committed authority with the `with-tls-trust` config plugin.
- [x] T004 [P] [US1] UNDERSTORY-ACCESS-R001.4 Add the public-text test over tracked files.
- [x] T005 [US2] UNDERSTORY-ACCESS-R002.1 Prove the PKCE pair against the published S256 vector.
- [x] T006 [US2] UNDERSTORY-ACCESS-R002.2 Read the endpoints from OIDC discovery.
- [x] T007 [US2] UNDERSTORY-ACCESS-R002.3 Build the authorization request and confine the web view.
- [x] T008 [US2] UNDERSTORY-ACCESS-R002.4 Validate the callback with typed refusals.
- [x] T009 [US2] UNDERSTORY-ACCESS-R002.5 Exchange the code and keep the tokens in the secure store.
- [x] T010 [US2] UNDERSTORY-ACCESS-R002.6 Remove the diagnostic auth logging.
- [x] T011 [US3] UNDERSTORY-ACCESS-R003.1 Prove one refresh for concurrent callers.
- [x] T012 [US3] UNDERSTORY-ACCESS-R003.2 Prove sign-out on a rejected refresh only.
- [x] T013 [US3] UNDERSTORY-ACCESS-R003.3 Prove sign-out clears the secure store.
- [x] T014 [US2] UNDERSTORY-ACCESS-R004 Prove the session gate routes.
