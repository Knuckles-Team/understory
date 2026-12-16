# UNDERSTORY-VIDEO — Repo onboarding video

Component: Repository documentation and onboarding
Part: understory.video — Repository video

Owner: understory. Cross-repo IDs: PIPE-PAGES-R071 (the video hosting rule that publishes this source as release assets).

## User Scenarios & Testing

### User Story 1 - Repo onboarding video (Priority: P1)

A new contributor opens the README. Inside one minute the video shows what Understory is. It shows how the app sits under the surrounding ecosystem. It shows how to start with the app. Onboarding needs no reading of the whole spec tree. The video is the shortest truthful path in. Its words come only from this repository's own documents.

**Acceptance Scenarios**:

1. **Given** the committed sources, **When** the owner cuts `video-0.1.0`, **Then** the release serves video, poster and audit at stable URLs. The README links them by release asset URL. The Pages deploy carries zero video bytes.

### Edge Cases

- A repository without a committed video source renders nothing. The release
  procedure refuses with the missing source named. It never half-publishes a video.
- A defective source fails the bound test. An empty sentence or a broken palette
  color refuses. The first defect names the refusal; the repository commits no half-state.

## Requirements

- **FR-001** (rows `UNDERSTORY-VIDEO-R001`, `UNDERSTORY-VIDEO-R001.1`): The repository commits `docs/video/script.json` and `docs/video/scene.json` as the single source of the narrated video. The script holds one sentence per beat. The scene holds the title and the palette. A bound test validates their shape and their grounding. The test proves the absence of private content.
- **FR-002** (row `UNDERSTORY-VIDEO-R001.2`): The video publishes as a release asset of the dedicated immutable `video-<version>` release. The README links it by release asset URL. The scene content digest records the re-render rule. The Pages deploy carries zero video bytes.

## Success Criteria

- **SC-001** (row `UNDERSTORY-VIDEO-R001`): The rendered video is 1920x1080 at 30 fps. Its narration lasts between 60 and 120 seconds.
- **SC-002** (row `UNDERSTORY-VIDEO-R001.1`): Every committed sentence holds at most 32 words. The committed source holds at most 40 sentences. One video stays inside one minute and a half.

## Assumptions

- The explainer-video production skill runs the offline render. Pipelines owns the hosting rule (PIPE-PAGES-R071). This repository owns the words, the palette and the digest record. It never owns the encoder.
- A narration sentence states only what this repository's README already states. The video adds no claim of its own.
