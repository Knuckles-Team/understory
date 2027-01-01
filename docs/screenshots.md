# Pictures of the app

These are photographs of the real app on a real phone. **Every name and number in them is
made up.** A stand-in of arbora on the computer gives the answers and the sign-in. No
account, server or stored sign-in is used.

## Chat

![A new chat with three ways to begin](assets/screenshots/start.png)

You ask, an agent works, and the answer comes back. The line under the title names the
other front doors at which you held this conversation.

![A conversation about two late orders](assets/screenshots/chat.png)

## Conversations

One list for the phone, the browser, the terminal, the desktop and the messenger.

![Six conversations with their time and their doors](assets/screenshots/conversations.png)

## Approvals

What runs, who asks and why. Nothing happens before you say yes.

![A message to two customers that waits for a yes](assets/screenshots/approvals.png)

## Runs

What needs you stands first, then what works now, then what was done.

![Runs in three groups](assets/screenshots/runs.png)

## Settings

![The person, the appearance and the connection](assets/screenshots/settings.png)

## Everything, memories, schedules and usage

Everything arbora can do for you, grouped and searchable.

![The list of everything arbora can do](assets/screenshots/everything.png)

![What arbora remembers, with its own buttons](assets/screenshots/memories.png)

![One card for each schedule](assets/screenshots/schedules.png)

![The tokens and runs of each model](assets/screenshots/usage.png)

![Link Telegram with a code](assets/screenshots/telegram.png)

![Stop all your agents](assets/screenshots/stop-agents.png)

![The models of arbora](assets/screenshots/models.png)

## Night and light

The app follows the phone, or the choice in the settings. Night is true black.

![A new chat in the light mode](assets/screenshots/light-start.png)

![A conversation in the light mode](assets/screenshots/light-chat.png)

![Approvals in the light mode](assets/screenshots/light-approvals.png)

![Runs in the light mode](assets/screenshots/light-runs.png)

## On a wide display

The inner display of a folding phone shows the navigation at the side and two panes.

![The conversations beside the open one](assets/screenshots/wide-chat.png)

![Approvals in one readable column](assets/screenshots/wide-approvals.png)

![Runs in one readable column](assets/screenshots/wide-runs.png)

![The light mode on a wide display](assets/screenshots/wide-light-chat.png)

## Take them again

Connect a phone with developer access. The first command makes a certificate that only
this computer and the build for the pictures trust.

```bash
python scripts/stand_in_arbora.py certificate /tmp/gallery
export UNDERSTORY_ARBORA_URL=https://localhost:18443
export UNDERSTORY_OIDC_ISSUER=https://localhost:18443/identity
export UNDERSTORY_TLS_CA_FILE=/tmp/gallery/ca.pem UNDERSTORY_TLS_DOMAINS=localhost
npx expo prebuild --platform android --clean
(cd android && ./gradlew assembleRelease)
adb install -r android/app/build/outputs/apk/release/app-release.apk
python scripts/capture_gallery.py /tmp/gallery
```

With an open folding phone, name the wide pictures:
`wide-chat wide-approvals wide-runs wide-light-chat`.
The data stands in `scripts/gallery_data.json`. `manifest.json` beside the pictures keeps
the digest of each one, and a test compares them.
