# UNDERSTORY-ACCESS — Deployment, sign-in and session

Owner: understory. Cross-repo IDs: none.
Public provenance: this repository's history; every required detail is below.

## Delivery mapping

Component: Access
Part: understory.access — Deployment, sign-in and session

Code: ../../app.config.js ../../plugins ../../src/lib/auth ../../src/lib/config.ts ../../src/app/_layout.tsx ../../src/app/sign-in.tsx

## User Scenarios & Testing

### User Story 1 - Build for a deployment (Priority: P1)

An operator builds the app for one deployment. The build carries the door, the identity provider and, if needed, a private certificate authority. Nothing about the deployment enters the repository.

**Acceptance Scenarios**:

1. **Given** the door and issuer variables, **When** the operator builds, **Then** the app config holds them under `extra.understory`.
2. **Given** a build without the door, **When** the app starts, **Then** it shows `CONFIG_MISSING` and calls nothing.
3. **Given** an authority file and its domains, **When** prebuild runs, **Then** the build trusts it for those domains only.

### User Story 2 - Sign in (Priority: P1)

A person signs in with their organization's identity provider. The app never sees the password and keeps only tokens in the secure store.

**Acceptance Scenarios**:

1. **Given** a signed-out person, **When** the app opens, **Then** the sign-in screen loads the provider's login page.
2. **Given** a callback with the matching state, **When** the app exchanges the code, **Then** the runs tab opens.
3. **Given** a callback with a foreign state, **When** it arrives, **Then** the app shows `STATE_MISMATCH` and offers a retry.

### User Story 3 - Stay signed in (Priority: P2)

A signed-in person keeps working while tokens refresh. A revoked session signs the person out.

**Acceptance Scenarios**:

1. **Given** a token near expiry, **When** two screens call the door, **Then** one refresh serves both.
2. **Given** a rejected refresh token, **When** a refresh runs, **Then** the person is signed out.
3. **Given** a network failure during refresh, **When** the access token is still valid, **Then** the session continues.

### Edge Cases

- The discovery document names another issuer: sign-in shows `DISCOVERY_ISSUER_MISMATCH`.
- The web view navigates to a third origin: the navigation is blocked.
- The authority file holds a private key: the build stops with `TLS_CA_HOLDS_KEY`.
- The identity provider returns `access_denied`: the error card shows the provider's description.

## Requirements

- **FR-001**: The build must take the deployment from its environment and refuse an unusable one. Rows: `UNDERSTORY-ACCESS-R001.1`, `UNDERSTORY-ACCESS-R001.2`.
- **FR-002**: The build must trust a private authority only for the supplied domains. Rows: `UNDERSTORY-ACCESS-R001.3`.
- **FR-003**: No tracked file may hold a deployment fact. Rows: `UNDERSTORY-ACCESS-R001.4`.
- **FR-004**: Sign-in must use the authorization-code flow with PKCE S256 and discovered endpoints. Rows: `UNDERSTORY-ACCESS-R002.1`, `UNDERSTORY-ACCESS-R002.2`, `UNDERSTORY-ACCESS-R002.3`, `UNDERSTORY-ACCESS-R002.4`.
- **FR-005**: The app must keep tokens only in the secure store and log no auth material. Rows: `UNDERSTORY-ACCESS-R002.5`, `UNDERSTORY-ACCESS-R002.6`.
- **FR-006**: The session must refresh once near expiry and end only on a rejected refresh or sign-out. Rows: `UNDERSTORY-ACCESS-R003.1`, `UNDERSTORY-ACCESS-R003.2`, `UNDERSTORY-ACCESS-R003.3`.
- **FR-007**: The root layout must route by session state. Rows: `UNDERSTORY-ACCESS-R004`.

## Success Criteria

- **SC-001**: A build with no deployment makes zero network calls. Rows: `UNDERSTORY-ACCESS-R001.2`.
- **SC-002**: Concurrent callers near expiry cause exactly one refresh request. Rows: `UNDERSTORY-ACCESS-R003.1`.
- **SC-003**: The public-text test finds zero deployment facts in tracked files. Rows: `UNDERSTORY-ACCESS-R001.4`.

## Assumptions

- A-1: Arbora declares the public PKCE client and its loopback redirect. Status: resolved-by-fact arbora `docs/identity.md`, section "Native MCP client sign-in". Decision: the defaults are `arbora-native-mcp` and the loopback redirect.
- A-2: The identity provider publishes OIDC discovery. Status: decided D-1. Decision: sign-in requires discovery; a provider without it is refused with `DISCOVERY_FAILED`.

## Why a new spec

The repository had no `specs/` tree. A search of the overstory, tuig and axil specs found browser and terminal identity rows only. No spec owns sign-in on a phone.

## Scope and interfaces

Owned: the build-time deployment, the TLS trust plugin, sign-in, the token lifecycle and the session gate. Consumed: the identity provider's OIDC endpoints. Non-goals: issuer discovery from the door; see [research.md](research.md), Alternatives.

## Traceability

| Label | Rows | Design section | Test ID | Evidence |
|---|---|---|---|---|
| FR-001 | `UNDERSTORY-ACCESS-R001.1`, `UNDERSTORY-ACCESS-R001.2` | plan.md Phase 1. | T-001, T-002 | |
| FR-002 | `UNDERSTORY-ACCESS-R001.3` | plan.md Phase 1. | T-003 | |
| FR-003 | `UNDERSTORY-ACCESS-R001.4` | plan.md Build contract. | T-004 | |
| FR-004 | `UNDERSTORY-ACCESS-R002.1` to `UNDERSTORY-ACCESS-R002.4` | plan.md Production caller chain. | T-005 to T-008. | |
| FR-005 | `UNDERSTORY-ACCESS-R002.5`, `UNDERSTORY-ACCESS-R002.6` | plan.md Phase 1. | T-009, T-010 | |
| FR-006 | `UNDERSTORY-ACCESS-R003.1` to `UNDERSTORY-ACCESS-R003.3` | data-model.md. | T-011 to T-013. | |
| FR-007 | `UNDERSTORY-ACCESS-R004` | plan.md Production caller chain. | T-014 | |
