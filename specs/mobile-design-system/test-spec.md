# UNDERSTORY-DESIGN — Test specification

Governing spec: [spec.md](spec.md).

## Row test entries

- `UNDERSTORY-DESIGN-R001.1`: `tests/design-tokens.test.ts::theme_values_equal_the_package_payload` — regenerate the theme module from the installed package and assert the committed module is byte-identical, and that every screen-facing palette, type, space and radius value in `src/theme.ts` equals the package's dark-theme value (modern colour syntax normalized, rem converted to px).
- `UNDERSTORY-DESIGN-R001.2`: `tests/design-tokens.test.ts::drift_check_fails_on_a_tampered_theme` — run the check on the committed module (passes), run it on a tampered copy via `--output` (fails naming that path), run it on a missing path (fails naming that path), and assert the committed check passes again.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | Retry and idempotency | Timeout or limit | Authz boundary | Upgrade, migration, rollback |
|---|---|---|---|---|---|---|---|---|
| `UNDERSTORY-DESIGN-R001.1` | A malformed reference or a non-colour value inside the colour group fails the generator instead of being guessed (covered by `UNDERSTORY-DESIGN-R001.1`). | n/a: the generator reads one pinned published payload. An absent install fails with the install instruction (covered by `UNDERSTORY-DESIGN-R001.2`'s check run). | n/a: the generator is a single-pass script; no concurrent writer exists. | A group missing from the payload fails the run before any file is written (covered by `UNDERSTORY-DESIGN-R001.1`). | Generation is deterministic: the same payload always renders the same bytes (covered by `UNDERSTORY-DESIGN-R001.2`'s byte comparison). | n/a: the generator runs in under a second on the whole token set. | n/a: the app holds no credentials on this path. | The package is pinned at an exact version. An upgrade changes the pin only through a deliberate bump; the drift check then forces regeneration (covered by `UNDERSTORY-DESIGN-R001.1`). |
| `UNDERSTORY-DESIGN-R001.2` | n/a: the check reads the same payload as generation; malformed input fails in generation (covered by `UNDERSTORY-DESIGN-R001.1`). | n/a: the same single-payload dependency as `UNDERSTORY-DESIGN-R001.1`. | n/a: the check is a read-only regeneration; it writes nothing. | A missing generated module fails the check with the path named (covered by `UNDERSTORY-DESIGN-R001.2`). | The check is idempotent: a clean tree passes on every run (covered by `UNDERSTORY-DESIGN-R001.2`). | n/a: the check adds one regeneration pass. | n/a: no authenticated surface. | After a package upgrade the check fails until the theme is regenerated, which is the point of the row (covered by `UNDERSTORY-DESIGN-R001.2`). |
