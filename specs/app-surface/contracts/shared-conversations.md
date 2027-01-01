# Seam: one list of conversations at every front door

Provider: arbora ARBORA-OPS-R909
Consumer: understory UNDERSTORY-SURFACES-R006, UNDERSTORY-SURFACES-R006.1

## Wire shape

`chats.list` takes `cursor` and `limit` (at most 100) and answers `{chats, next_cursor}`, the newest first. A chat is `{id, title, updated_at, turns, open, doors}`; `doors` names the clients that the person used, the last one first. `chats.get` takes `chat_id` and `limit` and answers one chat with `messages` in the order of asking and `left_out`, the number of older messages that are not in the answer. A message is `{task_id, asked, asked_at, agent, state, answer, message}`. `chats.update` takes `chat_id` and `title`. `chats.delete` takes `chat_id`. The phone goes on with a conversation by sending its `id` as the `contextId` of the message of `agents.run`; a message without one begins a new conversation, and the answer names it.

## Refusal codes

`NOT_FOUND` for a conversation that does not exist or belongs to another person. `REVISION_CONFLICT` when a run still works or its record changed meanwhile. A request never names an owner.

## Authoritative types

Arbora is authoritative for the list, the names and the messages. The phone keeps only which conversation is open.

## Test vectors

`tests/schemas/chats.json` holds the shapes and `tests/chat.test.tsx` reads them.
