# UNDERSTORY-VIDEO — Implementation plan

Governing spec: [spec.md](spec.md). Rows: [requirements.md](requirements.md).

## Summary

This feature adds the repository onboarding video. It commits the scene sources under `docs/video/`, the digest record, the bound contract test and the README embed. The live caller is the README. The explainer-video production skill owns the render. Pipelines owns the hosting rule, which its hosting PR carries open. The lane found reuse candidates first. Pipelines carries the digest reference implementation and the hosting rule. The fleet pilots carried the scene-source test shape. The change vendors nothing and renders nothing here.

## Technical Context

- **Language/Version**: JSON sources. The bound test follows the repository's own test tooling.
- **Primary Dependencies**: none beyond the test tooling. The production skill owns the offline render.
- **Storage**: N/A — the repository commits the sources as JSON documents.
- **Testing**: the repository's own suite runs the bound contract test. The rows name static shape, ceiling, grounding, privacy, digest and embed proofs.
- **Target Platform**: the repository's release assets and its test suite.
- **Project Type**: a documentation and onboarding asset inside an existing repository.
- **Performance Goals**: none beyond the suite's. The production skill owns the render cost.
- **Constraints**: narration stays inside 60-120 s and the sentence ceilings the spec names. No private content enters public surfaces.
- **Scale/Scope**: one video per repository release line.

## Constitution Check

- No second owner of a capability: pass. The explainer-video skill owns the render. Pipelines owns the hosting rule. This family cites both and copies neither.
- Every change binds to a spec row: pass. The family carries the rollup, the source row and the hosting row.
- Public text carries no internal host data: pass. The bound test scans all three committed files as public surfaces.

## Project Structure

```text
specs/repo-onboarding-video/            # new: the family (requirements, spec, plan, tasks, test-spec, research, checklists)
docs/video/script.json          # new: the narration source
docs/video/scene.json           # new: the title and palette
docs/video/digest.json          # new: the scene content digest record
tests/repo-video-doc.test.ts   # new: the bound contract test
README.md                  # existing: the release-asset embed block
specs/README.md            # existing: the family index line
```

## Phase 0: Research

research.md answers every unknown. The render belongs to the production skill, which consumes it by reference. No existing family owns the onboarding surface, so the family is new. The hosting path is the release-asset rule; the pipelines hosting PR carries it open.

## Phase 1: Design

- Owner: this family owns the words, the palette, the digest record and the README embed. The production skill owns the render. Pipelines owns the hosting rule.
- Cohesion: one capability per family — the repository's onboarding video. No subsystem behaviour enters it.
- Dependency direction: one-way. This family cites the neighbours in prose. The neighbours never cite this family.
- Interface depth: none. The family adds no abstraction, interface or port. The JSON shape is the whole interface.
- Special cases: a missing source, a stale digest and a private-content hit each refuse. The first defect names the refusal; the family never keeps a half state.
- State: none held. The repository commits the sources. The digest is a pure function of them.
- Environment: the repository's own test tooling and release assets. The family needs no engine, no network and no credential.

The family owns the repository's onboarding video. Each sentence echoes one README beat. The neighbours own the render and the hosting rule. Failure modes: a missing source refuses with the source named. A stale digest refuses before any upload. A private-content hit fails the suite.

## Phase 2: Task approach

tasks.md generates one task per row. The source task and the test task run first as one parallel pair. The hosting task follows the source task.

## Complexity Tracking

none

## Build contract

The suite is `npm test` plus the repository's hooks. The bound test joins the suite. The change adds documentation and one test. It games no scanner, duplicates no implementation and adds no dependency.

## Production caller chain

README.md carries the embed block. The owner cuts the dedicated immutable video release. The release serves the video asset. The production skill renders it offline under the pipelines hosting rule. The change deletes no obsolete path.

## Cross-repo seams

none

The neighbours own the hosting rule and the render. The rows and the research cite them in prose. This family owns no wire shape, so it lists no seam and adds no contract document.
