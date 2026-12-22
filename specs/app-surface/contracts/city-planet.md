# Shared planet seam

Provider: arbora ARBORA-FLEET-R160.1
Provider: arbora ARBORA-FLEET-R160.2
Provider: arbora ARBORA-FLEET-R160.3
Provider: arbora-city CITY-PLANET-R019.5
Consumer: understory UNDERSTORY-SURFACES-R030.4

## Wire shape

`ref` is `{ world_id, body_id, recipe_version }`.

- `fleet.city.planet.policy` `{ world_id }` -> `{ world_id, world_revision, policy, free_build, player_fire, bodies, recipe_version, rights, grant? }`
- `fleet.city.planet.edits` `{ ref, after_seq, limit: 1000 }` -> `{ entries, next_after_seq, end_seq, world_revision }`
- `fleet.city.planet.snapshots` `{ ref, brick_keys: 1..64, cursor? }` -> `{ records: [{ brick_key, last_seq, digest, bytes_b64 }], next_cursor?, world_revision }`

An entry is `{ seq, client_id, kind, op, params, bounds, edit_level, actor, tick, grant_id?, approval_id? }`. The city engine owns the names, the types and the limits: arbora-city CITY-PLANET-R019.5, table "Edit entry" in its data-model.md. Arbora adds `grant_id` only. The app keeps neither `actor` nor `grant_id`. A brick key is 32 lowercase hexadecimal digits in requests and answers.

All three go through the operation envelope in `../../arbora-door/contracts/served-operations.md`. The app calls no planet write.

## Refusal codes

- The door's codes pass through. `NOT_FOUND` stands for an unknown, a deleted and a closed world.
- `PLANET_DIGEST_MISMATCH`: a brick does not match its digest.
- `PLANET_ENTRY_UNKNOWN`: the app does not know the kind, the operation or the schema of an entry. The app raises it and stops at that sequence.

## Authoritative types

- Provider: the planet operations in the arbora repository.
- Consumer: `src/lib/arbora/ops.ts` (planned wrappers).

## Test vectors

- `tests/planet-reader.test.ts` (planned)
