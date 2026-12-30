# Ground kernel seam

Retired: the provider release ships no planet kernel archive. The consumer row `UNDERSTORY-SURFACES-R030.5` is retired.

Provider: arbora-city CITY-PACKAGE-R015
Provider: arbora-city CITY-PLANET-R019.6
Provider: arbora-city CITY-PLANET-R020.9
Consumer: understory UNDERSTORY-SURFACES-R030.5

## Wire shape

The city release holds `arbora-planet-kernel-<version>.tar.gz` and `kernel.json` with `{ version, recipe_versions, bytes, sha256 }`. `modules/planet-view/kernel.lock.json` (new) pins the version and the SHA-256. The build fetches the archive, checks it and links the crate into the native view.

## Refusal codes

- `PLANET_KERNEL_DIGEST`: the build refuses an archive that does not match the lock file.
- `PLANET_RECIPE_UNSUPPORTED`: the kernel of this build does not know the recipe version.

## Authoritative types

- Provider: the kernel crate in the arbora-city repository.
- Consumer: `modules/planet-view/rust/src/lib.rs` (new).

## Test vectors

- `tests/planet-view.test.tsx` (planned)
- The 1000 sample points of the archive, replayed on the device by `e2e/planet.device.ts` (planned).
