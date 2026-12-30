# KidsTracing / Mandarin Lab — architecture and developer guide

**Status snapshot (30 December 2026).** The graded voice experiment at [36778ed](https://github.com/luke1conroy/KidsTracing/commit/36778ed903077a180e07d898d60fec039a54dfd3) passed its [Android build](https://github.com/luke1conroy/KidsTracing/actions/runs/52595748776). The learner reported that short, flowing spoken turns were substantially better. That is useful subjective feedback, not proof of recognition accuracy, every phone capability or account cost. This is a separate Android experiment, not main. The five-minute voice experiment implements checkpoints, choices, adaptive challenge and progress backup at [9500136](https://github.com/luke1conroy/KidsTracing/commit/9500136aabe8f91ffc17dbf911d896fb89be6e5c). All 109 JavaScript and 3 Python installer tests, JVM guarded transport tests, server compile, Android build, signature verification and bundled ARM local voice model checks passed in [full Android validation](https://github.com/luke1conroy/KidsTracing/actions/runs/52647031814). Physical device checks remain. The signing secrets are not configured and the new development signing certificate differs from the previous APK; do not uninstall before a verified migration. Main is unchanged.

## 1. Product and scope

KidsTracing is the original offline tracing app for children. Mandarin Lab is the adult learning mode: vocabulary, tone and sentence drills, quizzes, guided role-play, spaced review, listening, local learner profiles, XP, streaks and achievements. Offline lessons remain available without a user account or network. The guided voice tutor is a separate experimental experience: short, natural, alternating spoken turns rather than filling out a form.

| Capability | Verified graded-voice preview | Five-minute experiment (implemented, device checks outstanding) |
| --- | --- | --- |
| Free-flowing tutor | Local bilingual Sherpa speech recognition, guarded user-account text generation, local Kokoro Mandarin speech and optional local Android English TTS; speaker finishes before mic opens | Preserve short replies and hands-free turn-taking. No simultaneous recording and playback. |
| Corrective practice | Explicit model-phrase repetition, recognized-text matching, missing/extra/replaced units, per-attempt feedback, scorecard after five exercises | Five-minute active lesson checkpoint; finish current speech, read summary, wait for explicit continue or finish. |
| Natural language learning | Valid free-form replies aren't scored against arbitrary target words | Two contextual possible answers when helpful, not mandatory; adapt semantic vocabulary, grammar and comprehension difficulty without treating word matches as a proficiency test. |
| Account | User-owned authorized account, guarded eligible Instant route (or explicitly authorized Sol Low only when Instant unavailable); no paid fallback | Keep one request per eligible independent conversation turn; no extra inference for scoring or summary. |
| Storage | Profile-scoped local JSON; app uninstall may delete all progress | Local backup/export and validated restore outside uninstallable storage, implemented, phone picker/restore checks outstanding. Stable signing setup required. |
| Voice quality | Local dynamically generated Kokoro speech, previously bundled audio for known phrases | Preserve CosyVoice pre-generated lesson assets where already available; no hosted dynamic synthesis. |

No Azure deployment, cloud speech recognition, shared API key, automatic paid fallback or mandatory sync is required by this design. The app does not fetch historical ChatGPT conversations or memories; its own bounded recent text context is supplied with an authorized response request. The earlier .NET/API-based tutor is a preserved inactive prototype.

## 2. C4-style views

### Level 1 — system context

```mermaid
flowchart LR
  Learner["Learner / parent"] --> App["KidsTracing and Mandarin Lab<br/>Android app"]
  App -->|"Sign-in via approved browser"| OAuth["ChatGPT account authorization"]
  App -->|"Guarded text only"| Responses["ChatGPT text response service"]
  Responses -->|"Structured text reply"| App
  App -->|"Optional local export / restore"| File["User-owned backup file"]
  CI["GitHub Actions build pipeline"] -->|"Signed preview APK and bundled models"| App
  Legacy["Old paid API prototype and Azure<br/>Inactive"] -.->|"Not a dependency"| App
```

The account service is the only selected online conversational dependency. An eligible account and explicit consent are required for live replies; connection/plan failure returns the learner to offline practice or an explicit stop. No credentials, transcripts or audio are exported to an app-operated server.

### Level 2 — containers on the Android device

```mermaid
flowchart TB
  U["Learner"] --> UI
  subgraph Device["Android device"]
    subgraph WebView["Capacitor WebView"]
      UI["React + TypeScript screens"]
      Lesson["Lesson and conversation state"]
      Grade["Local scoring and game rules"]
      JSON["Profile-scoped structured JSON"]
      UI --> Lesson --> Grade --> JSON
      Lesson --> Bridge
    end
    subgraph Native["Native Android container / Java"]
      Bridge["Capacitor plugin bridge"]
      ASR["Sherpa ONNX bilingual ASR"]
      Kokoro["Kokoro / Sherpa ONNX Mandarin TTS"]
      English["Android English TTS<br/>Offline voice if available"]
      Account["Native account auth and response transport"]
      Bridge --> ASR
      Bridge --> Kokoro
      Bridge --> English
      Bridge --> Account
      Assets["Bundled local models and lesson audio"]
      Assets --> ASR
      Assets --> Kokoro
      Backup["Android Storage Access Framework<br/>Five-minute experiment"]
      Bridge --> Backup
    end
    JSON -->|"Allowlisted progress only"| Backup
  end
  Account --> Service["ChatGPT authorized text service"]
  Backup --> Documents["User-selected document outside app storage"]
```

### Level 3 — tutor component responsibilities

```mermaid
flowchart LR
  UI["Voice session UI"] --> Turn["Turn coordinator"]
  Turn --> Audio["Local speech playback"]
  Turn --> Mic["Recognition / permission controller"]
  Mic --> Turn
  Turn --> Router["Local command and practice router"]
  Router --> Grader["Explicit model-phrase grader"]
  Grader --> Score["Attempts and scorecard / game state"]
  Router --> Guard["Consent, model, quota and session guard"]
  Guard --> Native["Authorized text bridge"]
  Native --> Validate["Validate structured response"]
  Validate --> Turn
  Turn --> Checkpoint["Five-minute active window<br/>Five-minute experiment"]
  Checkpoint --> Score
  Score --> UI
  Score --> Persist["Local profile state"]
  Validate --> Suggestions["Validated contextual choices<br/>Five-minute experiment"]
  Suggestions --> Turn
  Persist --> Backup["Versioned backup / restore<br/>Five-minute experiment"]
```

Components are responsibilities, not claims of a separate microservice. Dotted lines show an inactive historical dependency. Keep the learning logic testable as pure TypeScript and native plugins responsible for Android/framework/device interactions.

## 3. Technology choices

| Technology | What it is and where it runs | Why we use it |
| --- | --- | --- |
| React + TypeScript | UI components, state and typed learning rules in browser/WebView | Reuse one UI on web and Android; compiler checks contracts. **Not React Native.** |
| HTML/CSS | DOM layout and styling | Responsive and accessible without two sets of native screens. |
| Vite + Node/npm | Development server, TypeScript checking, bundling and JS tests | Repeatable builds and fast local feedback; not a phone runtime. |
| Capacitor | Native Android shell with embedded WebView and plugin bridge | JavaScript asks for a microphone or speech function through plugin; native Android handles permissions/hardware and returns the result to JavaScript. Not a CI/CD build tool. |
| Java + Android SDK | Native bridge classes under Android plugin scripts | Access microphone, neural models, local TTS, browser authorization, protected native state and document picker. Gradle assembles the APK. |
| Sherpa ONNX | On-device native speech inference | No cloud speech calls; bilingual input with suitable model bundles. |
| Kokoro neural TTS | Local Mandarin synthesis for fresh tutor text | Natural dynamic voice without computer, cloud speech API or per-utterance fee. Phone latency and voice quality must be measured, not assumed. |
| CosyVoice | Build-time synthesis of known pronunciation/lesson assets | Preserve natural pre-generated examples; not a hosted live dependency. |
| Android TTS | Separate English meaning/instruction playback | Avoid asking Mandarin voice to pronounce unrelated English text. Require local voice availability or show/communicate fallback clearly. |
| Python | Build tooling: audio generation, native plugin installation, pipeline checks | File/data processing, repeatable automation; no Python runtime on the phone. |
| Local JSON / WebView localStorage | Current profile progress, reviews, conversation and games | Simple offline persistence, no database server. Must survive version migration through backup. |
| Android Storage Access Framework (implemented in five-minute experiment) | File picker for user-owned export/restore | Keep progress outside uninstallable storage without granting broad filesystem permissions. |
| SQLite (future) | Embedded relational database on phone | Transactions and structured learning history; no cloud dependency. |
| ChatGPT account integration | Native authorization and authorized guarded text response | Own eligible account, no shared API key; plan and credits must be checked. |
| C# / ASP.NET Core | Earlier loopback-only tutor in `server/` | Preserved prototype with separate API billing, not current runtime. |
| GitHub Actions | Node, Java, Python, Android SDK, Gradle and artifacts | Automated verification and download packaging; CI does not establish phone acceptance. |
| Azure | Paused historical deployment experiments | No current dependency; no extra resource or deployment without approval. |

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
| `src/mandarin-lesson-checkpoint.ts`, `mandarin-graded-lesson.ts`, `mandarin-progress-backup.ts` | Local five-minute timer and XP, explicit repeat recognition grading and versioned progress export/restore |
| `src/mandarin-plan-sign-in.tsx`, `mandarin-plan-conversation.ts` | Account UI and guarded structured text protocol |
| [scripts/android-local-tts](../scripts/android-local-tts), [scripts/android-plan-auth](../scripts/android-plan-auth) | Java native plugins and authorization/HTTP foundation; generated Android project populated by installers |
| [scripts/generate-cosyvoice-audio.py](../scripts/generate-cosyvoice-audio.py), `scripts/generate-dialogue-audio.py`, `scripts/generate-pronunciation.py` | Python neural audio generation and packaging |
| [src/pronunciation-data](../src/pronunciation-data), `src/mandarin-data.json` | Bundled assets and curriculum data |
| [tests](../tests), [scripts](../scripts) | Node regression tests and Python/JVM build/test utilities |
| [server](../server), [CHATGPT-DIRECT-INTEGRATION.md](../CHATGPT-DIRECT-INTEGRATION.md) | Historical local paid-API prototype and direct-account integration notes |
| [.github/workflows](../.github/workflows), `capacitor.config.ts`, `package.json` | Build and Android packaging |


## 5. UML-style interaction sequences

### UC-01: Live voice turn (implemented graded-voice preview)

```mermaid
sequenceDiagram
  actor Learner
  participant UI as Turn coordinator
  participant ASR as Local bilingual Sherpa ASR
  participant Guard as Native authorization and guard
  participant Model as ChatGPT authorized text
  participant TTS as Local Kokoro Mandarin / English TTS
  Learner->>UI: Start consented lesson
  UI->>TTS: Speak short Mandarin prompt and optional English
  TTS-->>UI: Playback finished
  UI->>ASR: Open microphone
  Learner->>ASR: Natural spoken answer
  ASR-->>UI: Recognized text
  alt Valid independent reply and consent
    UI->>Guard: Bounded conversation text and eligible model
    Guard->>Model: Authorized text request, store false
    Model-->>Guard: Structured streamed reply
    Guard-->>UI: Validated Chinese, pinyin, meaning, correction
    UI->>TTS: Play Mandarin then optional English
  else No reliable text or guard failure
    UI-->>Learner: Explain locally, retry or offline option
  end
  TTS-->>UI: All speech ends before next microphone turn
```

No automatic retries, paid provider or unauthorized model fallback. Network carries text, not recorded microphone audio. Guarded live text requests require eligible model, consent and verified account/credit controls. [Official app usage guide](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites): app usage is not guaranteed unlimited; where available, a per-app limit below 100% prevents that app from using purchased credits. Prior transport discarded numeric usage fields, so no reliable historical token or monetary cost calculation is available. The five-minute usage summary displays actual completed-response usage counts only if supplied, never infer euro cost.

### UC-02: Correction, choice, explicit repeat (existing correction, implemented contextual choices)

```mermaid
sequenceDiagram
  actor Learner
  participant Turn as Voice coordinator
  participant Grade as Local recognized-text matcher
  participant Audio as Local speech
  participant Progress as Local scorecard
  Turn->>Audio: Explain correct model phrase and request repeat
  Audio-->>Turn: Speech ends
  Learner->>Turn: Recognized repeat
  alt No reliable transcript
    Turn-->>Learner: Ungraded, try again or skip
  else Explicit repeat target
    Turn->>Grade: Compare normalized expected and recognized units
    Grade-->>Turn: Matched, missing, substituted and extra units
    Turn->>Progress: Record attempt and transparent score
    alt Retry needed
      Turn->>Audio: Correct phrase and short English guidance
      Audio-->>Turn: Speech ends
      Learner->>Turn: Say it again, skip or stop
    else Completed or retry limit reached
      Turn->>Progress: Complete exercise once
      Turn->>Audio: Brief feedback and next natural question
    end
  end
  opt Optional help from validated current reply
    Turn->>Audio: Two short possible answers when useful
    Learner->>Turn: Choose, speak one, or use own Mandarin
  end
```

Grade only a clearly identified repetition task. Ignore punctuation differences and avoid treating silence/recognition errors as wrong words. Show expected phrase, recognized phrase, substitutions, missing and additional units and a transparent score denominator. A correct alternate independent reply may be valid even when it differs from an example. Word matching checks recognition output, not tone, phoneme or accent accuracy. Do not equate any score with Mandarin proficiency. The two suggestions must be from the validated existing response or a relevant local lesson; no added provider call merely to obtain options. Adaptive challenge should use learner-selected starting level and recent independent conversational understanding (vocabulary, comprehension, grammar), not automatic escalation on a good repetition score. Offer manual level choice and help.

### UC-03: Five-minute checkpoint (implemented in five-minute experiment, physical-phone verification outstanding)

```mermaid
sequenceDiagram
  actor Learner
  participant Coach as Active turn coordinator
  participant Timer as Five-minute active lesson timer
  participant Score as Local attempts and XP
  participant Audio as Local voice output
  Learner->>Coach: Start a lesson
  Coach->>Timer: Start active window
  loop Natural learning turns
    Coach->>Score: Record graded practice where applicable
    Timer-->>Coach: Window expires
  end
  Coach->>Coach: Finish current speech / turn safely
  Coach->>Score: Finalize window once
  Score-->>Coach: Attempts, graded words, progress and XP
  Coach->>Audio: Read concise summary, ask continue or finish
  Learner->>Coach: Explicit continue, finish or stop
  alt Continue
    Coach->>Timer: Start fresh window
  else Finish or no consent
    Coach->>Coach: Pause; do not extend silently
  end
```

A checkpoint is not a new conversation inference. No provider request for scorecards, repeated local exercises or local continue/stop handling. Set language/voice, session and help preferences while parked; do not interact with the screen while driving. Cancel must stop pending microphone/audio and prevent unintended late-result submission.

## 6. Build workflow and Python

### UC-04: Build the Android app — where Python fits (current)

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


## 7. Storage, backup and install safety

Current persistence is structured JSON, not MongoDB or SQLite. Use per-learner data namespaces; game state in `mandarin-game.ts` tracks XP, level, streaks, weekly quests and badges. The newer voice exercise summaries are local. Checkpoint scoring counts each recognized reply and window once and rewards participation/improvement rather than claiming pronunciation proficiency.

**Important:** debug APKs produced on ephemeral CI runners may have different signing identities. Android can reject a replacement update even if the package identifier is unchanged. Uninstalling to force installation deletes app-local state.

**Implemented backup (local tests passed; physical phone picker/restore not yet verified):** a versioned, allowlisted JSON export through Android's Storage Access Framework to a user-owned document location outside internal app storage. Import previews/validates schema and learner progress before explicit confirmation and replacement; preserve old data on validation/write failure. Do not export account tokens, auth secrets, raw audio or unrelated files. Keep and verify a backup before uninstalling. A new APK with backup support cannot recover already-deleted data or automatically export from an old app that lacks that feature.

```mermaid
sequenceDiagram
  actor Learner
  participant App as Local progress
  participant SAF as Android document picker
  participant File as User-owned backup document
  Learner->>App: Export progress
  App->>SAF: Choose destination
  SAF->>File: Write versioned allowlisted JSON
  File-->>App: Export result
  Learner->>App: Import existing backup
  App->>SAF: Select document
  File-->>App: Read data for validation
  App-->>Learner: Preview profiles and counts
  Learner->>App: Explicit confirmation
  App->>App: Restore validated data or retain original on failure
```

**Signing decision:** use a stable, private preview signing key protected in durable secure storage and referenced by protected CI secrets. Never commit signing keys or passwords, create an insecure shared deterministic production key, or assume two APKs match. Verify package ID and certificate fingerprint for upgrade compatibility. Until stable signing is configured and upgrade-tested, stop when update prompts ask for uninstall; preserve progress first. An existing older debug build may permit a separately authorized local recovery/export, if it still exists; do not promise recovery without testing.

**Future SQLite:** keep repository interfaces and migration transactional/idempotent. Local entities may include learner, lesson, attempt, review schedule, session summary, game event and preferences. Backup before migration, validate counts and totals, keep old data until success. Cross-device sync only for demonstrated need.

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

Conceptual future schema, not implemented SQLite.

## 8. Decisions and roadmap

| Decision | Why | State |
| --- | --- | --- |
| React + Capacitor | Shared UI and native device bridge | Accepted |
| Offline first | Low cost and robust practice | Accepted |
| Authorized learner account and guarded eligible model | No separate paid API or shared key | Experimental, verify account eligibility and limits |
| Local Kokoro dynamic speech plus bundled CosyVoice assets | Natural Mandarin, no hosted voice service | Experiment, device voice quality/latency acceptance needed |
| Local score and adaptive semantic challenge | Practice, not a pronunciation examination | Current repeat scoring; next checkpoint & contextual challenge candidate |
| Local persistence and durable backup | Preserve learner progress through releases | JSON existing; backup and stable signing pending validation |
| No Azure by default | Avoid idle/usage costs | Accepted hold |
| Local SQLite and no mandatory sync | Reliable structured history without server | Future migration |

Next: test the full checkpoint/retry/choices/authentication/cancellation/English playback path on a real phone; measure response latency and naturalness; verify local progress restore and same-signer upgrade; spaced review of missed words; weekly first/final attempt score and practice coverage; adaptive English support; later true pronunciation/tone coaching only with an appropriate validated assessment model. Track token/usage metrics only when explicitly returned. A separate developer review is required before distribution to other accounts, including model licensing and plan eligibility.

## 9. Develop and validate

- Node 24, `npm ci`, `npm run dev`, `npm test`, `npm run build`.
- Android packaging: `npx cap add android` if not generated, follow CI's native installers, `npx cap sync android`, Gradle; see the exact current workflows under [.github/workflows](../.github/workflows).
- Test actual phone: permissions, microphone after playback, short turns, correct/retry/skip/cancel, English voice selection, input errors, model and consent guards, five-minute checkpoint and explicit continuation, persistence/restart, backup round-trip and upgrade identity. Verify offline operation separately from account inference; do not make real account requests as part of routine CI.
- Preserve the experiment branch and existing main until the learner's go/no-go. Update diagrams and decision states alongside behavior.

See [README](../README.md), [voice lesson experiment notes](../VOICE-LESSON-EXPERIMENT.md), [pronunciation documentation](../PRONUNCIATION.md), [Mandarin progress notes](mandarin-progress.md) and [direct integration foundation](../CHATGPT-DIRECT-INTEGRATION.md).


## Research-informed personalization roadmap (not implemented)

- Spaced retrieval: revisit missed words in later sessions and measure delayed recall in unfamiliar conversational contexts, rather than treating points or immediate repetition as evidence of fluency. [Second-language spacing meta-analysis](https://onlinelibrary.wiley.com/doi/abs/10.1111/lang.12479).
- Oral corrective feedback: retain the short model phrase → learner retry sequence, and test whether prompting a corrected answer helps transfer. [Oral corrective feedback meta-analysis](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/abs/oral-feedback-in-classroom-sla/4999EE1C8379B2BF026B148EAF373CA1).
- Dialogue practice: adapt meaningful questions and assess comprehension/grammar/vocabulary in new contexts, independently of transcription matches. [Dialogue-based CALL speaking meta-analysis](https://www.cambridge.org/core/journals/recall/article/dialoguebased-computerassisted-language-learning-systems-for-second-language-speaking-development-a-threelevel-metaanalysis/31847710516602398819C5E594038E7B).
- Mandarin tones: explicit tone instruction followed by practice with different voices. [Mandarin tone learning study](https://onlinelibrary.wiley.com/doi/full/10.1111/modl.12619). The present ASR score does not measure tone accuracy.
- Learner-owned interest selector (optional choose/surprise): Irish current affairs, Limerick/local news, world news, Premier League football, rugby, Warhammer 40K and other learner-selected interests. Never hard-code one learner's interests for all users. Generated hobby dialogue must be labeled as fictional/general practice; dated current news must use verified attributed source excerpts and not model-generated claims. Future news intake should send only the selected short excerpt/topic, spoken Chinese at the learner's level, English meaning, one follow-up question, no unapproved scraping or paid provider. No live news source is connected in this release.

- **Mandarin Radio (proposed):** dated sourced snippets personalized to selected learner interests, Mandarin normal/slower playback and optional spoken English. Hands-free passive listening while driving (no screen or quiz); comprehension and retrieval only when stationary. Test delayed vocabulary recall from meaning-focused input: [incidental vocabulary learning meta-analysis](https://www.cambridge.org/core/journals/language-teaching/article/how-effective-is-second-language-incidental-vocabulary-learning-a-metaanalysis/E38E3468FD2090B1FA3051051DE8E70C). No new provider or live feed is enabled. Proposed selectable/skip-any story queue, voice-only next/skip/repeat/slower/stop, plus optional fictional hobby episodes about 40K painting ideas/techniques or hypothetical army building from models the learner lists. These are learner-selected interests, not automatically inferred from unrelated account data. Never present unverified current news as fact. Never require interaction while driving; defer quizzes until stationary.

- Build efficiency (implemented): the generated offline dialogue asset pack is cached by generator/curriculum hashes and validated against current expected keys and MP3 format. The final validation reused 544 clips from the exact digest-pinned previous APK with matching source hashes. Otherwise it regenerates locally; no native validation or sign-off is skipped.
