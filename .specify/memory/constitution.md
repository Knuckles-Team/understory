# Understory constitution

This repository inherits the [organization constitution](https://github.com/Knuckles-Team/pipelines/blob/main/.specify/memory/constitution.md) version 1.14.0. Every article of that constitution applies here. This file adds only the rules and limits of this repository.

**Inherits**: organization constitution v1.14.0 | **Version**: 1.0.0 | **Ratified**: 2026-12-10 | **Last amended**: 2026-12-10

## Organization standards

- [Spec standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/spec-standard.md): one owning spec per capability, computed states, `Spec:` trailers.
- [Ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md): which repository owns which requirement.
- [Wording standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ste.md): sentences of 20 words or fewer, with `must`, `should`, or `may`.

## Repository articles

### R-I. The phone shows; arbora decides

Understory presents and takes input. It must read data and send effects only through arbora's served operations. It computes no decision and holds no record beyond the session, the chat thread and the activity baseline. An operation the app needs and arbora does not serve is filed as an arbora row, never built in the app.

**Enforced by:** [Ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md), understory row; `src/lib/arbora/client.ts` is the one network path to the door, proved by `tests/client.test.ts`.

**Plan check:** Does every data call in the change go through `invoke` in `src/lib/arbora/client.ts`?

### R-II. Honest states

A screen shows served data, or an honest loading, empty or error state. A refused read shows its code and request id. It is never read as an empty result.

**Enforced by:** UNDERSTORY-DOOR-R002 and UNDERSTORY-SURFACES-R007 with their bound tests.

**Plan check:** Does each new screen show served data or an honest state, and surface every refusal?

### R-III. A deployment is build-time configuration

The door URL, the identity provider and any private certificate authority come from the build environment. No tracked file holds a real host name, address, certificate or local path.

**Enforced by:** UNDERSTORY-ACCESS-R001 and its bound tests, including `tests/public-text.test.js`.

**Plan check:** Does the change add a deployment fact to a tracked file?

### R-IV. Generated native projects stay generated

`android/` and `ios/` are generated from `app.json`, `app.config.js` and config plugins. They are never edited or committed.

**Enforced by:** `.gitignore` and the `gitignore-convergence` hook.

**Plan check:** Does the change configure native behaviour through a config plugin?

## Repository limits

| Limit | Value | Source |
|---|---|---|
| Door call timeout | 25 s | `src/lib/arbora/client.ts` |
| Lint warnings | 0 | `package.json` `lint` script |

Amend this file in a reviewed change. State the impact in the pull request. When the organization constitution changes its version, update the **Inherits** line in the same change.
