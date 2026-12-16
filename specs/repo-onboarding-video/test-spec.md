# UNDERSTORY-VIDEO — Test specification

Governing spec: [spec.md](spec.md).

## Row test entries

- `UNDERSTORY-VIDEO-R001.1`: `tests/repo-video-doc.test.ts::the_video_source_shape_is_valid`, `::the_video_source_stays_inside_the_sentence_ceiling`, `::the_video_source_names_its_grounding`, `::the_video_source_holds_no_private_content`. The committed source passes each bound test.
- `UNDERSTORY-VIDEO-R001.2`: `tests/repo-video-doc.test.ts::the_scene_content_digest_matches_the_sources`, `::the_readme_links_the_video_by_release_asset_url`. The digest record matches the sources, and the README embed resolves.

## Failure modes

| Row | Invalid input | Missing dependency | Concurrency or race | Partial failure | `Retry and idempotency` | Timeout or limit | Authz boundary | `Upgrade, migration, rollback` |
|---|---|---|---|---|---|---|---|---|
| `UNDERSTORY-VIDEO-R001.1` | `UNDERSTORY-VIDEO-R001.1` (an empty sentence refuses) | n/a: the bound test reads no external service. | n/a: one test process reads the files. | n/a: validation refuses before any upload. | n/a: the suite reruns identically. | n/a: the suite bounds the run. | n/a: the test reads the checkout only. | n/a: no state persists. |
| `UNDERSTORY-VIDEO-R001.2` | `UNDERSTORY-VIDEO-R001.2` (a stale digest refuses) | n/a: the README holds a plain release URL. | n/a: one release cuts per version. | n/a: a missing asset fails the release procedure. | n/a: cutting the release is idempotent. | n/a: the release procedure bounds the run. | n/a: only the owner cuts a release. | n/a: a removed release fails the embed check. |
