# Planet link seam

Provider: understory UNDERSTORY-SURFACES-R030.1
Provider: understory UNDERSTORY-SURFACES-R030.3
Consumer: arbora-city CITY-PERF-R019.7

## Wire shape

`understory://planet?world=<id>&body=<id>&at=<latitude>,<longitude>,<height>`

- `world` and `body`: 1 to 64 letters, digits, `-` or `_`.
- `at`: decimal degrees and metres in game space. Latitude -90 to 90, longitude -180 to 180, height -100000 to 10000000.
- No other parameter. The link never holds a token, a name or the address of a door.

The install page is open (`UNDERSTORY-SURFACES-R030.3`). It takes no parameter. The host of the browser game supplies its address.

## Refusal codes

- `PLANET_LINK_INVALID`: a value is missing, repeated, unknown or outside its range.

## Authoritative types

- Provider: the link reader of the app, open (`UNDERSTORY-SURFACES-R030.1`).

## Test vectors

- Open with the provider.
