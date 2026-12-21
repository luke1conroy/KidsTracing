# Mandarin Lab progress

Updated 2026-12-20. Development branch: `feature/mandarin-lab`; draft PR #3. This is a living checklist, not a release certification.

| Work | Status | Tracking |
|---|---|---|
| Mobile navigation redesign | Implemented; earlier Android build passed | #5 |
| CosyVoice replacement | Review samples generated; replacement APK pending | #5 |
| Mixed quizzes and mistake revision | Implemented; initial web validation passed | #6 |
| Score history, topics, levels, study mode and streaks | Committed; latest validation pending | #6 |
| Expanded vocabulary and structured curriculum | 156 entries; new audio generator coverage committed; validation pending | #6 |
| Progress dashboard integration | Committed; validation pending | #6 |
| Live voice tutor | Implemented in preview; deployment and device testing pending | #4 |

## Release gates
- [ ] Latest web tests and Android build pass.
- [ ] Verify replacement audio coverage across kids and adult practice.
- [ ] Native speaker checks pronunciation, including 二 and tones.
- [ ] Test quiz scoring, revision, streaks and profile isolation on Android.
- [ ] Verify offline operation and mobile layout.
- [ ] Update README with verified APK link.

## Next
Validate quiz dashboard and expanded audio; continue structured curriculum. Keep offline lessons free and avoid paid provisioning without approval.

## Course update
- Seven selectable beginner modules; topic passes recorded at 80% with at least four answered questions. Not a fluency or mastery certification.
- Audio skips excluded from scored totals. Latest changes pending validation.
- Web and tutor checks passed for audio-generator commit f074b38; Android build and CosyVoice generation still pending.

- Per-question spaced repetition committed; validation pending.
- Added 32 adult vocabulary entries for transport, time, feelings and directions. Audio generation and device verification pending.

## Verified CosyVoice build
- Run 50657515049 passed at f074b38. [APK ZIP](https://github.com/luke1conroy/KidsTracing/actions/runs/50657515049/artifacts/17379617922). Contains 124 vocabulary entries, not later spaced repetition or 156-entry expansion. Device and native pronunciation checks remain open.

## Combined release validation
- Commit 86954d8: [standard validation run 50662681604](https://github.com/luke1conroy/KidsTracing/actions/runs/50662681604) passed web, tutor and Android jobs.
- [CosyVoice run 50662681603](https://github.com/luke1conroy/KidsTracing/actions/runs/50662681603) is generating the full offline pack; APK not yet verified.
- Audio cache now includes adult vocabulary and the candidate workflow triggers on curriculum changes.
- Avoid further audio-source changes until the candidate finishes, to avoid cancelling the active build.

- Combined CosyVoice run 50662681603 passed; [latest APK ZIP](https://github.com/luke1conroy/KidsTracing/actions/runs/50662681603/artifacts/17382615685). 156 entries, quizzes, course progress and spaced repetition. Device and pronunciation checks remain outstanding.

- Conversation curriculum (#7): nine guided scenarios, 19 turns; target 50 scenarios. New audio/build and spoken-response validation pending.

- #7: speak-first mode and optional zh-CN browser speech recognition committed. Exact transcript matching only; alternative valid replies and pronunciation are not assessed. Device recognition, permissions and build validation remain release gates.
