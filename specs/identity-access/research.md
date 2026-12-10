# UNDERSTORY-ACCESS — Research

## Grounding

- Entry point: `src/app/_layout.tsx:72` renders the session gate.
- Entry point: `src/app/sign-in.tsx:22` runs the sign-in view.
- Entry point: `app.config.js:44` resolves the build-time app config.
- Caller: `src/lib/arbora/client.ts:84` asks `getFreshAccessToken` (`src/lib/auth/tokens.ts:160`) for each door call.
- Data store: the secure store key `understory.tokens.v1` in `src/lib/auth/tokens.ts:91`.
- Contract: the identity provider's OIDC discovery document, read in `src/lib/auth/discovery.ts:33`.
- Existing row: none before this spec; this spec adds `UNDERSTORY-ACCESS-R001` to `UNDERSTORY-ACCESS-R004`.
- Cross-repo row: none; arbora declares the native PKCE client in `docs/identity.md:36` of the arbora repository.

## Assumptions

- A-1: Arbora declares the public PKCE client and its loopback redirect. Status: resolved-by-fact `docs/identity.md:43` of the arbora repository. Decision: the defaults are `arbora-native-mcp` and `http://127.0.0.1:19876/mcp/oauth/callback`.
- A-2: The identity provider publishes OIDC discovery. Status: decided D-1. Decision: sign-in requires discovery and refuses `DISCOVERY_FAILED` without it.
- A-3: A loopback redirect works inside an embedded web view. Status: resolved-by-fact `src/app/sign-in.tsx:22`, proved on the reference Android phone on 2026-12-09. Decision: intercept the redirect before it loads.
- A-4: A deployment may serve its door under a private authority. Status: decided D-2. Decision: the authority is a build-time input; certificates a person installs are not trusted.

## Gap sweep

- crud: n/a: the session has no records beyond the token entry, covered by UNDERSTORY-ACCESS-R002.5 and UNDERSTORY-ACCESS-R003.3
- consumers: UNDERSTORY-ACCESS-R003.1
- config: UNDERSTORY-ACCESS-R001.1
- docs: UNDERSTORY-ACCESS-R001.1
- observability: UNDERSTORY-ACCESS-R002.6
- security-privacy: UNDERSTORY-ACCESS-R002.3
- performance: n/a: one discovery request per run and one refresh per expiry window
- deploy: UNDERSTORY-ACCESS-R001.3
- non-goals: n/a: issuer discovery from the door waits on an arbora row; see Alternatives

## Contradictions

- same-repo: none found against the rows of this repository
- cross-repo-index: none found against the arbora identity rows
- constitution: none found
- ecosystem-boundaries: none found; the app reaches only the identity provider and the door

## Alternatives

- Trust certificates a person installs on the device. Rejected: any installed authority then intercepts the door.
- Commit the deployment's authority certificate. Rejected: it names a private deployment in a public repository.
- Read the issuer from the door's protected-resource metadata. Rejected: arbora serves no such document today; it is requested as an arbora row.
- Keep provider-specific endpoint paths. Rejected: discovery is the open standard and works with any provider.

## Decisions

- D-1: Sign-in requires OIDC discovery of the configured issuer.
- D-2: A private authority is build-time configuration scoped to named domains.

## Review

- Author: the understory lane agent
- Reviewer: an independent review agent, 2026-12-10
- R-1 Four caller-chain cites named the enclosing function. Closed by: UNDERSTORY-ACCESS-R002.3, UNDERSTORY-ACCESS-R002.4, UNDERSTORY-ACCESS-R002.5, UNDERSTORY-ACCESS-R003.3
- R-2 The refresh row omitted the no-refresh-token path. Closed by: UNDERSTORY-ACCESS-R003.1
