# Seam: the phone as the host of the city page

Provider: arbora-city CITY-PACKAGE-R001
Consumer: understory UNDERSTORY-SURFACES-R008.2

## Wire shape

The package ships `dist/embed`, a page with its script, and the command `fetch-kit.js`, which fetches and checks the asset kit. Before the page runs, the host sets `window.arboraCityHost` to `{transport, kitBaseUrl, capabilities}` and sends the event `arbora-city:host`. `transport.invoke(op, params)` answers with a promise. The page calls only the operations of `source/operations.json`.

## Refusal codes

`REFUSED` with the code of arbora in `detail`, `UNAVAILABLE` when arbora does not answer, `TIMEOUT` when it answers too late.

## Authoritative types

The package is authoritative for the page, the kit and the list of operations. Arbora is authoritative for every answer.

## Test vectors

`tests/city.test.tsx` answers messages of the page and reads the answers as the page does.
