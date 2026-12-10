# UNDERSTORY-ACCESS — Data model

## Entities

| Entity | Fields | Home |
|---|---|---|
| Deployment | `arboraUrl`, `oidcIssuer`, `oidcClientId`, `oidcRedirectUri`, `oidcScopes` | `extra.understory` of the app config. |
| StoredTokens | `accessToken`, `refreshToken`, `expiresAt` (epoch ms), `scope`, `claims` | secure store key `understory.tokens.v1`. |
| OidcEndpoints | `issuer`, `authorizationEndpoint`, `tokenEndpoint` | memory, one per app run. |

## State machine: session

| From | Event | To |
|---|---|---|
| loading | tokens-absent | signedOut |
| loading | tokens-present | signedIn |
| signedOut | code-exchanged | signedIn |
| signedIn | refresh-succeeded | signedIn |
| signedIn | refresh-failed-transient. | signedIn |
| signedIn | refresh-rejected | signedOut |
| signedIn | sign-out | signedOut |

Initial: loading
Terminal: none
Refusal: a refused exchange keeps `signedOut` and shows the provider error code.
Illegal pairs: every pair not in the table. From loading: code-exchanged, the three refresh events and sign-out. From signedOut: the token events, the three refresh events and sign-out. From signedIn: the token events and code-exchanged.
