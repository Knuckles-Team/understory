# Understory specifications

These specs follow the ecosystem [spec standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/spec-standard.md): one owning spec per capability, extend an existing spec before creating one, one ID and title form, one file set. The `spec-standard` gate enforces it. Start from the templates in `.specify/templates/`. The [constitution](../.specify/memory/constitution.md) records the rules of this repository.

## States

States are `SPECIFIED`, `LANDED` and `VERIFIED`. The generator computes them; no spec file writes one. See the [spec standard](https://github.com/Knuckles-Team/pipelines/blob/main/reference/spec-standard.md#states).

## Owner map

| Prefix | Repository specs | Responsibility |
|---|---|---|
| `MEDULLA` | [medulla](https://github.com/Knuckles-Team/medulla/tree/main/specs) | Facts, records, query, reasoning and decisions |
| `ARBORA` | [arbora](https://github.com/Knuckles-Team/arbora/tree/main/specs) | The door: admission, auth, served operations |
| `SCION` | [scion-sdk](https://github.com/Knuckles-Team/scion-sdk/tree/main/specs) | Connector contracts and transports |
| `CITY` | [arbora-city](https://github.com/Knuckles-Team/arbora-city/tree/main/specs) | The city engine and its data-source contract |
| `OVERSTORY` | [overstory](https://github.com/Knuckles-Team/overstory/tree/main/specs) | The browser app and its design tokens |
| `UNDERSTORY` | this repository | What a person sees and does on a phone |

## Local specifications

- [`UNDERSTORY-ACCESS`](identity-access/spec.md) — build-time deployment configuration, sign-in with PKCE, the token lifecycle and the session gate.
- [`UNDERSTORY-DOOR`](arbora-door/spec.md) — the served-operation client, its typed refusals and the error state every screen shows.
- [`UNDERSTORY-SURFACES`](app-surface/spec.md) — navigation and the runs, task, approvals, elevation, chat, activity, hosted-surface and settings screens. It also holds the Code tab that hosts the bundled editor.
- [UNDERSTORY-VIDEO — Repo onboarding video](repo-onboarding-video/spec.md)
- [`UNDERSTORY-DESIGN`](design-language/spec.md) — the design language shared with the browser app: generated tokens, light and dark themes, the primitives and the worded states.
