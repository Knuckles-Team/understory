# Understory

<p align="center">
  <img src="assets/icon.png" alt="Understory icon" width="128" />
</p>

<p align="center">
  <strong>The Arbora mobile app: runs, approvals, chat and activity.</strong><br>
  <sub>Android now. iOS next. Every read and effect goes through the one door.</sub>
</p>

<p align="center">

[![CI](https://github.com/Knuckles-Team/understory/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Knuckles-Team/understory/actions/workflows/ci.yml)
[![GitHub license](https://img.shields.io/github/license/Knuckles-Team/understory)](LICENSE)
[![GitHub last commit (by committer)](https://img.shields.io/github/last-commit/Knuckles-Team/understory)](https://github.com/Knuckles-Team/understory/commits/main)
[![GitHub issues](https://img.shields.io/github/issues/Knuckles-Team/understory)](https://github.com/Knuckles-Team/understory/issues)
[![GitHub top language](https://img.shields.io/github/languages/top/Knuckles-Team/understory)](https://github.com/Knuckles-Team/understory)

</p>

**Narrated overview:** [watch the video (about a minute)](https://github.com/Knuckles-Team/understory/releases/download/video-0.1.0/final.mp4) ·
[poster frame](https://github.com/Knuckles-Team/understory/releases/download/video-0.1.0/poster.png)

## Overview

Understory is the phone surface of the Arbora ecosystem. It sits beside the
browser workspace (Overstory), the terminal (Tuig) and the desktop (Axil). A person
signs in with their organization's identity provider and works through the
operations that Arbora serves.

| Understory owns | Other components own |
|---|---|
| Screens, navigation and honest loading, empty and error states | Served operations, admission and auth (Arbora) |
| Sign-in on the device and secure token storage | Facts, records and decisions (Medulla) |
| Local notifications while the app runs | The city engine (Arbora City) |

Understory holds no data of its own beyond the session, the chat thread and
the activity baseline on the device. It computes no decision.

## Key capabilities

- **Sign-in** with the authorization-code flow and PKCE (S256), endpoints from OIDC discovery, tokens in the platform secure store.
- **Runs**: the owned agent tasks, a prompt that starts a run, task detail with output and confirmed cancellation.
- **Approvals**: elevation requests with the request digest shown before approval; a person revokes their own requests and active grants.
- **Chat**: a thread with the ecosystem through `agents.run`, kept on the device.
- **Activity**: task and elevation changes while the app runs, with local notifications.
- **Hosted surfaces**: the city, decision evidence and markets pages in a web view.
- **Honest errors**: every refusal shows its code, message and request id, with a retry.

## Documentation

- [Specifications](specs/README.md): the requirements, plans, tasks and bound tests of this repository.
- [Constitution](.specify/memory/constitution.md): the rules this repository adds to the organization constitution.
- [Ecosystem boundaries](https://github.com/Knuckles-Team/pipelines/blob/main/reference/ecosystem-boundaries.md): which repository owns what.

## Architecture

```
src/
  app/                 expo-router routes
    (tabs)/            runs · approvals · chat · activity · city
    task/[id].tsx      task detail
    elevation/new.tsx  elevation request
    sign-in.tsx        authorization code + PKCE in a web view
    settings.tsx       identity, door override, hosted surfaces
  lib/
    arbora/            served-operation client and typed operations
    auth/              PKCE, OIDC discovery, tokens, session provider
    config.ts          the deployment of this build
plugins/
  with-tls-trust.js    build-time trust for a private certificate authority
app.config.js          reads the deployment settings at build time
```

Every call is `POST <door>/api/v1/ops/<operation>` with the person's bearer
token, a request id and, for effects, an idempotency key. The door answers
with the served-operation envelope `{ok, result | error, meta}`.

## Configuration

A build carries its deployment. Nothing about a deployment is committed to
this repository. The builder sets these variables:

| Variable | Required | Meaning |
|---|---|---|
| `UNDERSTORY_ARBORA_URL` | yes | The https URL of the Arbora door |
| `UNDERSTORY_OIDC_ISSUER` | yes | The https issuer URL of the identity provider the door trusts |
| `UNDERSTORY_OIDC_CLIENT_ID` | no | The public PKCE client Arbora declares; default `arbora-native-mcp` |
| `UNDERSTORY_OIDC_REDIRECT_URI` | no | The loopback redirect of that client; default `http://127.0.0.1:19876/mcp/oauth/callback` |
| `UNDERSTORY_OIDC_SCOPES` | no | Space-separated scopes; must include `openid` |
| `UNDERSTORY_TLS_CA_FILE` | no | Path to a PEM certificate authority that signs the door and the identity provider |
| `UNDERSTORY_TLS_DOMAINS` | with the CA | Comma-separated domains that authority may sign |

A build without the door or the issuer opens on a `CONFIG_MISSING` screen and
calls nothing.

### Private certificate authority

A private deployment whose door uses a certificate from its own authority
supplies that authority at build time. Keep the certificate file outside the
repository, for example in the deployment secrets, and point the build at it:

```bash
export UNDERSTORY_ARBORA_URL=https://arbora.example.org
export UNDERSTORY_OIDC_ISSUER=https://id.example.org/realms/example
export UNDERSTORY_TLS_CA_FILE=/secure/location/private-ca.pem
export UNDERSTORY_TLS_DOMAINS=example.org
npx expo prebuild --platform android --clean
```

The config plugin copies the certificate into the generated Android resources
and writes a network security config. That config trusts the certificate for
those domains only. The system store stays trusted, cleartext stays off, and
certificates a person installs on the device are not trusted. The build stops
with a typed code (`TLS_CA_MISSING`, `TLS_DOMAINS_MISSING`, `TLS_DOMAIN_INVALID`,
`TLS_CA_UNREADABLE`, `TLS_CA_NOT_PEM`, `TLS_CA_HOLDS_KEY`) when the settings are
incomplete or unsafe.

## Design language

The app shares the browser app's design language. It reads the published token package `@knuckles-team/arbora-design-tokens` through `src/theme/tokens.package.ts`. The mapping covers the light and dark colour roles and the type, spacing, radius, target, motion and elevation scales. The lockfile pins the package version exactly. The bound theme test proves the app reads it. The app follows the phone's light or dark setting unless a person picks one in Settings.

## Quick start

```bash
npm ci
npm run typecheck
npm run lint
npm test
```

The app needs a development build, because it uses native modules:

```bash
export UNDERSTORY_ARBORA_URL=https://arbora.example.org
export UNDERSTORY_OIDC_ISSUER=https://id.example.org/realms/example
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

The `android/` and `ios/` folders are generated. Never edit them by hand;
change `app.json`, `app.config.js` or a config plugin and generate again.

## Status

The screens that read graph-backed operations need a fixed Arbora release.
These are runs, approvals, activity and chat results. Arbora tracks the
event-loop defect that blocks them. Until it is deployed, those
screens show the door's `INTERNAL` refusal with its request id. Sign-in, TLS,
navigation and the error states work. See
[specs/app-surface/research.md](specs/app-surface/research.md).

## Contributing

Issues and pull requests are welcome. Read [AGENTS.md](AGENTS.md). Every
change starts as a row in [specs/](specs/README.md), and every commit carries
a `Spec:` trailer. Run the type check, the lint and the tests before opening
a pull request.

## License

Understory is available under the [MIT License](LICENSE).
