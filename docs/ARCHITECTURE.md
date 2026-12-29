# KidsTracing / Mandarin Lab — architecture and developer guide

**Status snapshot:** 29 December 2026, Mandarin Lab feature branch, [verified source](https://github.com/luke1conroy/KidsTracing/commit/7b03f3e9ab1277d7540afe24901644ec4613c362). [Validation](https://github.com/luke1conroy/KidsTracing/actions/runs/52497073174) and [CosyVoice Android candidate](https://github.com/luke1conroy/KidsTracing/actions/runs/52497073191) passed. This is a development preview, not a main release or confirmation of physical-device behavior.

## 1. Product and current status

KidsTracing is the original offline tracing app for children. Mandarin Lab is the adult learning mode: vocabulary, tone and sentence drills, quizzes, guided role-play, spaced review, listening while driving, local learner profiles, XP, streaks and achievements. The current preview includes 20 scripted dialogues and typed/on-device spoken example-reply checking, with pinyin, corrections and bundled audio. Example-reply matching is not pronunciation scoring or an assessment of all valid Mandarin answers.

The intended online tutor is a separate capability: use the learner's own eligible ChatGPT account, explicitly discovered **Instant only**, with no API key or paid fallback. Today the native sign-in UI supports experimental authorization and model discovery; the in-app conversation preview deliberately makes no provider request. Real Android sign-in, plan-backed text inference and dynamic CosyVoice synthesis remain unverified. Keep offline lessons usable regardless of account availability. The earlier .NET/API-based tutor is a separate developer prototype, not the selected architecture; Azure deployment remains paused.

## 2. Technology choices

| Technology | What it is and where it runs | Why we use it |
| --- | --- | --- |
| React + TypeScript | UI components, state, typed learning rules in `src/`; browser/WebView | Reuse one UI across web and Android; compiler checks data contracts. This is **not React Native**. |
| HTML/CSS | DOM layout and styling, e.g. `src/mandarin-lab.css` | Responsive, accessible, fast iteration without separate native layouts. |
| Vite + Node/npm | Development server, TypeScript checking, bundling and JS tests; developer/CI, not phone | Fast local feedback and repeatable app builds. |
| Capacitor | Native Android shell with embedded WebView and plugin bridge | Packages web assets as an APK; lets JS call native Android microphone, text-to-speech and sign-in plugins. Avoid duplicating the React UI. |
| Java + Android SDK | Native bridge classes under `scripts/android-local-tts/` and `scripts/android-plan-auth/` | Access native device capabilities, platform permissions and secure account handling. Gradle assembles the APK. |
| Python | Build tooling; audio generation, native plugin installation, pipeline checks | Good for file/data processing, model inference, automation and tests. No Python runtime is needed on the phone for bundled audio. |
| CosyVoice / Kokoro | Neural TTS used in build workflows to pre-generate pronunciation assets | Natural Mandarin examples without calling a paid speech API in normal practice. CosyVoice synthesis for arbitrary live text is not currently proven on the phone. |
| Local JSON / WebView localStorage | Current learner, review, quiz, conversation and game state | Simple offline persistence, no backend or database server. |
| SQLite (proposed) | Embedded relational database on device | Free local persistence and transactions as history grows; migration and backup required. Not implemented yet. |
| ChatGPT account integration (experimental) | Official subscription-authorized sign-in, native authorization and model-discovery foundation | User-owned account; no shared API key. Model and plan access must be verified, no automatic paid route. |
| C# / ASP.NET Core (.NET 10) | Earlier loopback-only tutor in `server/` | Preserved prototype; separate API billing, **not required** for current offline or proposed direct plan-backed route. |
| GitHub Actions | Node, Java, Python, Android SDK, Gradle and artifact pipeline | Automated verification and downloadable debug APK; CI is not a physical phone test. |
| Azure (paused) | Historical deployment experiments | No current dependency. Reuse only if a later hosting need is demonstrated and approved. |

## 3. System context (current vs intended)

```mermaid
flowchart LR
  L["Learner"] --> UI
  subgraph Device["Android device (current)"]
    UI["React + TypeScript in Capacitor WebView"]
    UI --> Lessons["Tracing and Mandarin learning logic"]
    Lessons --> Store["Profile-scoped localStorage JSON"]
    Lessons --> Audio["Bundled Mandarin recordings"]
    UI --> Bridge["Capacitor native Java plugins"]
    Bridge --> Mic["Android on-device recognition"]
    Bridge --> TTS["Offline Android TTS when available"]
    Bridge --> Auth["Experimental native account sign-in"]
  end
  Auth --> Browser["External browser / official ChatGPT authorization"]
  Auth --> Models["Eligible Instant model discovery"]
  UI -. "Future, explicit consent" .-> Responses["Plan-authorized ChatGPT text responses"]
  Responses -. "Future dynamic speech" .-> TTS
  Store -. "Proposed migration" .-> SQLite["On-device SQLite"]
  CI["GitHub Actions / Python build tools"] --> Audio
  CI --> UI
  Legacy["Old .NET API / Azure path, paused"] -. "Not required" .- UI
```

Dotted paths are proposals/legacy, not asserted working runtime dependencies. The account connection does not read the user's historic ChatGPT conversations or memories; this app supplies bounded conversation context when live inference is eventually enabled.

## 4. Repository map

| Path | Responsibility |
| --- | --- |
| [src/main.tsx](../src/main.tsx), `src/trace.ts`, `alphabet.ts`, `numbers.ts`, `shapes.ts` | Original children's tracing entry point and exercise logic |
| [src/mandarin-lab.tsx](../src/mandarin-lab.tsx), `mandarin-lab.css` | Adult mode and mobile navigation |
| `src/mandarin-adult-vocabulary.ts`, `mandarin-drills.ts`, `mandarin-scenarios.ts`, `mandarin-worlds.ts` | Curriculum and role-play content |
| `src/mandarin-learning.ts`, `mandarin-daily.ts`, `mandarin-conversation-progress.ts`, `mandarin-missed-replies.ts` | Learning rules, local review and daily progress |
| `src/mandarin-game.ts`, `mandarin-game-ui.tsx`, `mandarin-rewards.ts` | XP, level, streak, achievements, weekly quests and reward UI |
| `src/mandarin-conversation.tsx`, `mandarin-plan-preview.tsx`, `mandarin-plan-reply.ts` | Scripted practice and reply checking |
| `src/mandarin-local-speech.ts`, `mandarin-speech-session.ts`, `mandarin-voice.ts` | Speech capture orchestration, late-result protection, audio playback |
| `src/mandarin-plan-sign-in.tsx`, `mandarin-plan-conversation.ts` | Experimental account UI and pure structured response protocol; not live inference |
| [scripts/android-local-tts](../scripts/android-local-tts), [scripts/android-plan-auth](../scripts/android-plan-auth) | Java native plugins and authorization/HTTP foundation; generated Android project populated by installers |
| [scripts/generate-cosyvoice-audio.py](../scripts/generate-cosyvoice-audio.py), `scripts/generate-dialogue-audio.py`, `scripts/generate-pronunciation.py` | Python neural audio generation and packaging |
| [src/pronunciation-data](../src/pronunciation-data), `src/mandarin-data.json` | Bundled assets and curriculum data |
| [tests](../tests), [scripts](../scripts) | Node regression tests and Python/JVM build/test utilities |
| [server](../server), [CHATGPT-DIRECT-INTEGRATION.md](../CHATGPT-DIRECT-INTEGRATION.md) | Historical local paid-API prototype and direct-account integration notes |
| [.github/workflows](../.github/workflows), `capacitor.config.ts`, `package.json` | Build and Android packaging |

## 5. Runtime sequence diagrams

### UC-01: Complete a guided Mandarin dialogue (current)

```mermaid
sequenceDiagram
  actor Learner
  participant UI as Guided conversation
  participant Audio as Local audio playback
  participant Speech as Native speech plugin
  participant Check as Example reply matcher
  participant Progress as Local learning state
  Learner->>UI: Choose profile and scenario
  UI->>Audio: Play bundled prompt
  alt Speak reply
    Learner->>UI: Speak your reply
    UI->>Speech: Check permission and start on-device
    Learner->>UI: Stop and check
    UI->>Speech: Stop recognition
    Speech-->>UI: Recognized text
  else Type reply
    Learner->>UI: Enter Mandarin or tone-marked pinyin
  end
  UI->>Check: Compare transcript with example
  alt Example matches
    Check-->>UI: Correct
    UI->>Progress: Update result and progress
    UI-->>Learner: Feedback and continue
  else Different or unavailable
    Check-->>UI: Different from example
    UI-->>Learner: Show pinyin and example, retry or choose
  end
  Learner->>UI: Finish dialogue
  UI->>Progress: Save completed session and review state
```

Speech availability depends on the phone and installed Mandarin recognition data. No cloud recognition fallback from the app. A recognition failure is not proof of wrong speech; valid alternative replies may differ from the example. Offline preview history is component memory; guided dialogue scores and missed replies have persisted per-profile storage.

### UC-02: Connect account then use Instant (sign-in/model discovery implemented; conversation proposed)

```mermaid
sequenceDiagram
  actor Learner
  participant UI as React sign-in UI
  participant Native as Android plan auth
  participant Browser as Official browser authorization
  participant Plan as ChatGPT plan service
  Learner->>UI: Consent, continue with ChatGPT
  UI->>Native: Begin authorization
  Native->>Browser: Open official sign-in
  Browser-->>Native: Authorization callback
  Native->>Native: Verify callback, token and account
  Native-->>UI: Verified or failed status
  Learner->>UI: Check Instant models
  UI->>Native: Discover eligible models
  Native->>Plan: Authorized model discovery
  Native-->>UI: Explicitly labelled Instant models or none
  Note over UI,Plan: Current preview stops here
  opt Future explicit live reply after credit safeguards
    Learner->>UI: Speak or type and submit
    UI->>Native: Bounded text history and selected Instant model
    Native->>Plan: Official plan-backed response
    Plan-->>Native: Structured streaming response
    Native-->>UI: Mandarin, pinyin, English, correction
    UI-->>Learner: Display and available local audio
  end
```

No automatic model upgrade, paid fallback, token logging, or API key. Current sign-in UI states session is held in memory and lost on app close. Persistent secure credential handling, Android callback and account-specific generation require verification. Before any live request, confirm eligible Instant, user consent, plan usage and credit settings. [Official app usage guide](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites): app usage is not guaranteed unlimited; where available, a per-app limit below 100% prevents that app from using purchased credits. On missing model, quota failure or invalid stream, return to offline practice.

### UC-03: Build the Android app — where Python fits (current)

```mermaid
sequenceDiagram
  participant CI as GitHub Actions
  participant Py as Python audio generator
  participant Model as Local CosyVoice model in CI
  participant Web as Vite and React
  participant Cap as Capacitor / native installer
  participant Gradle as Android Gradle
  CI->>Py: Generate samples and offline pronunciation pack (if cache miss)
  Py->>Model: Synthesize known Mandarin utterances
  Model-->>Py: Audio waveforms
  Py-->>CI: Generated JSON audio pack and sample artifacts
  CI->>Web: npm test and npm run build
  Web-->>Cap: Bundled web assets
  CI->>Cap: Generate Android app, Python installers register Java plugins
  Cap-->>Gradle: Android project and synchronized assets
  Gradle-->>CI: Debug APK
```

Python does not serve the React UI at runtime. It is an excellent learning area for Python: inspect the generator CLI, data extraction, caching, dependency management and validation; inspect installer scripts for pathlib, text transformations, repeatable changes and tests. Start with reading small input/outputs and unit tests rather than running an expensive complete model generation just to learn.

## 6. Storage and gamification

```mermaid
flowchart TD
  A["Select local learner"] --> B["Load profile-scoped JSON"]
  B --> C["Daily plan / quiz / dialogue"]
  C --> D["Attempt or completed exercise"]
  D --> E["Learning and review logic"]
  D --> F["Game state: XP, streak, quests"]
  E --> G["Persist local progress and due reviews"]
  F --> G
  G --> H["Updated Today and Progress screens"]
```

Currently the device stores structured JSON, not MongoDB and not SQLite. Game rules in `mandarin-game.ts` calculate XP and levels, streaks, weekly quests and badges; a separate per-phrase reward avoids repeating the same speaking reward within a day. No need for remote sync to support one device.

**Proposed SQLite migration, not done:** maintain a local repository interface and versioned schema. Possible logical entities: learner, lesson, attempt, review schedule, conversation summary, game event, preferences. Keep transcript retention optional and local; store account tokens separately in protected native storage, never in the progress DB or export. Import old JSON transactionally and idempotently; back up, validate profile totals and preserve original data until success. Add user-controlled export/restore; cross-device sync only if a real requirement emerges.

```mermaid
erDiagram
  LEARNER ||--o{ ATTEMPT : records
  LESSON ||--o{ ATTEMPT : receives
  LEARNER ||--o{ REVIEW_SCHEDULE : has
  LESSON ||--o{ REVIEW_SCHEDULE : schedules
  LEARNER ||--o{ CONVERSATION_SUMMARY : completes
  LEARNER ||--o{ GAME_EVENT : earns
  LEARNER ||--|| PREFERENCES : owns
```

Conceptual proposed model, not an actual schema.

## 7. Decision records and use cases

| Decision | Rationale | State / tradeoff |
| --- | --- | --- |
| ADR-01 React + Capacitor | Share web UI with Android; native APIs through plugins | Accepted; WebView/native permissions need device tests |
| ADR-02 Offline first | Lessons usable without network; no server cost | Accepted; bundled voice only covers known content |
| ADR-03 User-owned ChatGPT account, Instant only | Avoid separate paid API; simple sign-in | Target; official plan eligibility and Android integration must be tested |
| ADR-04 No Azure deployment by default | Avoid idle/usage costs and earlier paid voice route | Accepted hold; preserve existing resources until cost/dependency review |
| ADR-05 Local SQLite, no sync | Structured history; transactions; a single-device database is sufficient | Proposed; migration/export acceptance outstanding |
| ADR-06 Game-like UI | Motivate short daily practice and visible learning progression | Existing XP/streak/quests; expand only where it improves learning |
| ADR-07 Reuse bundled speech before considering dynamic hosting | Avoid hidden cost and unnecessary infrastructure | Current static pack; dynamic CosyVoice still unverified |

Additional use cases: UC-04 offline vocabulary quiz (update review and XP, confirm persistence after restart); UC-05 wrong response (immediate correction, replay example, retry, no false pronunciation claim); UC-06 learner profile switch (no progress bleed); UC-07 passive driving lesson (configure while parked, no interaction while driving); UC-08 proposed backup/restore (same profile totals, no auth credentials); UC-09 proposed sharing (each user has own eligible account, no centralized usage/payment or data sync; distribution and model licence review first).

## 8. Develop, test, extend

- Local web: Node 24, `npm ci`, `npm run dev`, `npm test`, `npm run build`.
- Android packaging: `npx cap add android` if not generated, follow CI's native installers, `npx cap sync android`, Gradle; use [workflow source](../.github/workflows/cosyvoice-preview.yml) as the exact reference for model preparation and build inputs.
- Validate on phone: install preview alongside original, verify profiles persist, offline lesson, mic permission/denial, Stop and check, double tap protection, typed fallback, audio quality and account browser return. CI doesn't establish runtime permissions or live speech quality.
- Before first live tutor: confirm Instant eligibility and no purchased credits or API fallback; verify one permitted plan-backed response, usage attribution, no unexpected charge. No deployment until approved.
- Keep this architecture guide, Mermaid diagrams and decision states current when behavior changes. Extend with focused design records for SQLite migration, native authentication, audio pipeline and onboarding. Prefer docs-only changes without invoking unnecessary Android CI.

See [existing README](../README.md), [pronunciation documentation](../PRONUNCIATION.md), [Mandarin progress notes](mandarin-progress.md) and [direct integration foundation](../CHATGPT-DIRECT-INTEGRATION.md).
