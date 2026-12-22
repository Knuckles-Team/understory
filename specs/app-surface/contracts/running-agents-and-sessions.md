# Seam: running agents and live sessions

Provider: arbora ARBORA-CAPACITY-R755
Consumer: understory UNDERSTORY-SURFACES-R022
Provider: arbora ARBORA-CAPACITY-R756
Consumer: understory UNDERSTORY-SURFACES-R022
Provider: arbora ARBORA-FLEET-R140.8
Consumer: understory UNDERSTORY-SURFACES-R023
Provider: arbora ARBORA-FLEET-R140.9
Consumer: understory UNDERSTORY-SURFACES-R023

## Wire shape

The app reads a page of agents or sessions and sends a control with the id of one of them and an idempotency key.

## Refusal codes

The view shows the code of the operation unchanged and adds none.

## Authoritative types

The answer models of arbora own the types. The client holds no copy.

## Test vectors

`tests/running-agents.test.tsx` and `tests/session.test.tsx` (planned).
