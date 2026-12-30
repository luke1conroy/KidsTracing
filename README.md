## Architecture and developer guide

[Architecture, technology choices, C4-style context/container/component views, UML sequence diagrams and decisions](docs/ARCHITECTURE.md) — offline lessons, hands-free Mandarin tutor, Capacitor native bridge, local speech engines, guarded ChatGPT account connection, local progress and the proposed SQLite migration. The guide separates verified previews from ongoing experiments. The earlier Azure/paid API tutor is paused.

## Verified Mandarin Android experiment

- [30 December five-minute voice Android APK ZIP](https://github.com/luke1conroy/KidsTracing/actions/runs/52647031814/artifacts/18198655281) — validated at [9500136](https://github.com/luke1conroy/KidsTracing/commit/9500136aabe8f91ffc17dbf911d896fb89be6e5c). Includes spoken scorecard/continue, contextual answer choices, adaptive conversation and progress export/restore. Local automated checks and Android build passed; phone behavior remains to test. **The new debug signature differs from the previous APK; do not uninstall the older app before a verified progress migration.**
- [29 December graded-voice Android APK ZIP](https://github.com/luke1conroy/KidsTracing/actions/runs/52595748776/artifacts/18177297312) — verified build at [36778ed](https://github.com/luke1conroy/KidsTracing/commit/36778ed903077a180e07d898d60fec039a54dfd3). Local Mandarin speech, bilingual learning support, corrective repetition and guarded account text conversation. User feedback on the short talking flow was positive; this is an experiment, not a main release or comprehensive phone acceptance.
- [Voice lesson experiment notes](VOICE-LESSON-EXPERIMENT.md).

Sign in to GitHub and extract the APK from the temporary artifact, or use the verified direct APK provided by the project maintainer. If Android rejects an update due to signing, **do not uninstall until you have a verified backup that survives uninstall**. See the [backup and signing section](docs/ARCHITECTURE.md#7-storage-backup-and-install-safety). The new five-minute/backup build is linked above; its in-place update signature is incompatible with the earlier debug preview. Stable signing has not yet been configured.

## Earlier previews (historical)

- [CosyVoice Android APK ZIP — 22 December](https://github.com/luke1conroy/KidsTracing/actions/runs/51014281163/artifacts/17531577095)
- [Kokoro Android APK ZIP — 22 December](https://github.com/luke1conroy/KidsTracing/actions/runs/51015097870/artifacts/17528821423)
- [Earlier curriculum preview](https://github.com/luke1conroy/KidsTracing/actions/runs/50662681603/artifacts/17382615685)

The following original KidsTracing guide describes the older tracing release, not the current Mandarin voice experiment.

# KidsTracing

An offline tracing app for young children. Practise **uppercase letters A–Z**, **numbers 1–100**, **eight shapes**, and **100 beginner Mandarin lessons** with tone-marked Pinyin and English.

## Download APK

**[Download the KidsTracing Android test APK (v0.10.1)](https://raw.githubusercontent.com/luke1conroy/KidsTracing/9e05ea1d63a09ed0f71606350e8a2e44a930a61d/downloads/KidsTracing-0.10.1-test.apk)**

Open the downloaded `.apk` file on Android and follow the install prompts. You don't need Node.js or Android Studio to use this download. This signed test build is not a Play Store release.

## How to play

1. Open **Letters**, **Numbers**, **Chinese** or **Shapes**. Swipe the card row or tap any exercise in **All cards**. In Numbers, tap **25** to jump straight to it.
2. Start at the **green dot** and follow the arrow. For a multi-stroke exercise, lift your finger after each stroke and start again at the next green dot. Use a finger on a phone or tablet, or drag with a mouse.
3. Finish the exercise to earn a gold star. Tap **Next** to move on, or **Trace again** to repeat it. **Back** and **Next** are also available while practising. The score counts each finished card once.\n4. Tap **Listen** to hear a letter, number, Mandarin character or word. The **Sound** toggle mutes the celebration without hiding the star or disabling Listen.

### Chinese: Characters and Words

- **Characters** gives one large character its own board. The first ten cards are **一, 二, 三, 四, 五, 六, 七, 八, 九, 十** in counting order. Try **木** or **百** under **All cards**.
- **Words** shows the full word with Pinyin and English. Trace one character at a time in stroke order. For **你好**, you trace **你** and then **好** before the star appears.

Finished cards stay marked on the same device, in the same browser or app installation, while local app data is kept. There are no accounts, ads, analytics or cloud progress sync. The Android app’s exercises work offline.

## Run locally

Install **Node.js 24** and **npm**, then run:

```sh
git clone https://github.com/luke1conroy/KidsTracing.git
cd KidsTracing
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` to check the tracing logic, or `npm run build` to create the production files in `dist/`. Use `npm run preview` to serve that production build locally.

## Run on Android

Install Android Studio and the SDK/JDK required by the project's Capacitor version. Follow the [Capacitor Android guide](https://capacitorjs.com/docs/android) for emulator or device setup.

```sh
# First time only: build the web files and generate the Android project.
npm run build
npx cap add android

# After web changes, rebuild and copy the updated files into Android.
npm run android:sync

# Open the project, select a device or emulator, and press Run.
npx cap open android
```

Listen uses [bundled synthetic pronunciation](PRONUNCIATION.md) and does not use a microphone or network connection.\n\n## Mandarin stroke data

The stroke guides are adapted from Make Me a Hanzi and bundled with the app. See [source and licensing notes](MANDARIN-DATA.md) for attribution and licence details.

## Mandarin Lab (development preview)

Open Mandarin Lab from the KidsTracing header. The adult mode offers vocabulary recall with local spaced review, written tone recognition and sentence construction. It reuses existing bundled audio when available and requires no account or API key. Vocabulary review progress is separate from children's tracing progress. Cumulative vocabulary, tone, sentence and listening scores are stored locally. The Progress tab recommends a skill after checking practice coverage and accuracy. Listening exercises use existing bundled recordings and do not require a microphone. Tone recognition is not microphone-based pronunciation assessment. The existing APK above does not include this development preview.

Choose or add a local adult learner when entering Mandarin Lab. Learner 1 retains the previous default review and skill data. Other learners have independent local storage keys; these profiles are not authenticated accounts and do not change children's tracing progress. Conversation offers scripted role-play at home, ordering food and getting around, with optional translations and reply explanations. Completed guided conversation scores are now stored per learner, and weak dialogues are prioritised for review. This is not a generative AI tutor or speech assessment.

### Daily plan

The Today tab creates four five-minute practice suggestions per local calendar day, including an adaptive focus. Progress counts submitted answers rather than elapsed minutes or mastery. Each adult profile has its own daily log.

### Optional AI tutor backend (developer preview)

The `server/` project targets .NET 10 and listens on loopback only. The AI Tutor tab connects through the local Vite development proxy. Set `OPENAI_API_KEY`, `MANDARIN_TUTOR_TOKEN` (a long random local access token) and `MANDARIN_TUTOR_MODEL` (an available API model) as environment variables outside the repository. Run `dotnet run --project server/MandarinTutor.csproj --no-launch-profile`. POST JSON with a message field to http://127.0.0.1:5088/api/tutor using Authorization: Bearer followed by the local access token. The submitted text and bounded recent history are sent to the API; do not include personal data. API usage may incur separate charges. The endpoint accepts up to eight recent turns and limits input and output size. Set MANDARIN_TUTOR_DAILY_LIMIT to an explicit number from 1 to 100 before starting the server; default zero disables requests. The UTC daily counter is persisted in the current OS user's local application data and reserved before each provider request. Failed provider calls also consume allowance. Unreadable quota data blocks requests. This is a single-instance local request allowance, not a monetary spending cap. Do not expose it publicly. Android integration, production authentication, distributed quotas, monetary spending limits and live testing are pending. The existing offline activities do not use this endpoint.

Run npm run dev in a second terminal and open the loopback browser URL. Choose an adult learner, open AI Tutor, enter the local access token (not the provider API key), and explicitly enable online requests. Recent chat history stays in component memory and is sent with subsequent messages; leaving the tab clears it. No provider requests occur in the offline modes.


### Android preview and device checks

The [first successful Android preview build](https://github.com/luke1conroy/KidsTracing/actions/runs/50613291842) includes a debug APK in its Artifacts section. GitHub artifacts expire after 14 days. The preview uses a separate application ID (ie.kidstracing.mandarinpreview) and does not migrate existing KidsTracing progress. Debug signing keys may change between builds; do not uninstall an existing app to resolve a signature conflict without considering its local data.

Device smoke test checklist (not yet verified on a physical device):

- Install alongside the original KidsTracing app; confirm both open.
- Open Mandarin Lab, create two learners and confirm independent progress.
- Complete vocabulary, tones, sentences, listening and conversation activities.
- Close and reopen the preview; confirm daily and vocabulary progress persists.
- Enable airplane mode and repeat offline activities.
- Try microphone permission, record, stop and play back; if unsupported, continue using text exercises.
- Confirm AI Tutor explains that Android online integration is unavailable.
- Return to children's tracing and verify existing tracing and audio functionality.

The successful CI build verifies compilation and automated tests, not device behaviour or pronunciation accuracy.

### Download Mandarin Lab Android preview

[Download the latest verified preview APK (ZIP)](https://github.com/luke1conroy/KidsTracing/actions/runs/50645432064/artifacts/17374390447) — built 20 December 2026; expires 3 January 2027. Sign in to GitHub, extract `app-debug.apk`, and install alongside KidsTracing. For newer builds, see [Mandarin Lab validation runs](https://github.com/luke1conroy/KidsTracing/actions/workflows/mandarin-validation.yml?query=branch%3Afeature%2Fmandarin-lab). Device testing remains outstanding.

### Drive & listen (development preview)

While parked, choose a learner, open **Drive & listen**, connect Bluetooth and select 10, 20, 30 or 45 minutes. The lesson automatically plays bundled Mandarin vocabulary twice with pauses and English meanings if bundled English audio or a local English system voice is available. Previously missed vocabulary is prioritised where present in the audio deck. No microphone, scoring, or interaction is required. Stop before leaving the activity. Do not operate the app while driving. Android background playback, screen lock, Bluetooth routing and audio interruptions require device testing; this is not Android Auto integration. The linked APK includes Drive & listen. Check the validation runs for newer builds.

### Mandarin Lab 2.0 preview

The adult UI has a refreshed mobile layout and pinyin-first guided chat, sentence tiles, recall and speaking prompts. Guided chat has normal and slow replay. Drive & listen offers everyday dialogue playback with English meanings, or vocabulary review. Android CI generates a separate adult audio pack using the public Kokoro v1.1-zh neural model (female and male Mandarin voices, British English narration), so these scripted dialogues do not require a cloud API key. The children's original recordings are unchanged. For a local build with the same audio, install Python sherpa-onnx and FFmpeg, extract the model linked in PRONUNCIATION.md, then run `python scripts/generate-dialogue-audio.py /path/to/kokoro-multi-lang-v1_1` before `npm run build`. Without generated recordings, compatible local system voices are used where available. Voice quality, device playback and screen-off behaviour require listening tests.

The local developer AI tutor now requests paired Chinese, pinyin and English in a structured reply, with normal/slow replay through local voices. It is still not a live Android AI voice conversation; cloud realtime voice, Azure speech integration, automatic pinyin for arbitrary text, and pronunciation scoring remain future work. No new paid API calls are made by this build. The verified preview APK linked above includes the 2.0 offline dialogue pack and UI. Live voice remains a developer preview.

### Live voice tutor (issue #4, local developer preview)

The **Live tutor** tab uses WebRTC speech-to-speech with the OpenAI Realtime API and the marin voice. The model is instructed to speak natural beginner Mandarin, allow pauses, correct mistakes gently in English, and provide bilingual learning cards via a function call. Cards require nonempty Chinese, tone-marked pinyin and English fields; model accuracy and whether it emits a card every turn require live testing. This is coaching, not calibrated phoneme or tone assessment.

To test on a PC, configure the existing server-side OPENAI_API_KEY and MANDARIN_TUTOR_TOKEN, set MANDARIN_REALTIME_MODEL to a Realtime audio model available to your API project, and explicitly set MANDARIN_REALTIME_DAILY_LIMIT=1 (allowed 0–5, default 0). Run the .NET server and npm run dev as above. Open the local browser, choose Live tutor, enter the local token, consent to microphone transmission, and start. The API key never enters the browser. The browser ends the connection after five minutes, on leaving the tab, or when hidden; a persistent server-side quota limits session creation, not audio tokens or money. The server also records the provider call ID and attempts to hang up at five minutes or on explicit exit, retrying expired calls every five seconds and retaining unresolved call state across restarts. A new call is blocked until the previous call is cleared. This is not a guaranteed monetary cap: provider outages, signaling failures or server downtime can delay termination. Do not expose this loopback service publicly. No API calls are made during CI.

Acceptance checks: natural two-way conversation, interruptions, beginner pauses, correct bilingual cards after spoken turns, correction of deliberately wrong grammar, graceful mic denial, mute/end, five-minute timeout, quota rejection, no secret in the client. Android still requires an authenticated HTTPS deployment and physical-device microphone and WebRTC tests. Do not use live tutoring while driving; use passive Drive & listen instead.

#### Android live voice deployment (single-user preview)

The Android build accepts an optional public, non-secret HTTPS service origin via repository Actions variable `MANDARIN_VOICE_URL` (or local build environment variable `VITE_MANDARIN_VOICE_URL`). Do not put an API key or token in either variable. If no origin is configured at build time, enter a trusted HTTPS service origin in the app's Live tutor connection settings. The APK declares RECORD_AUDIO; runtime permission and WebRTC playback must be tested on a device.

For a private single-user deployment, keep Kestrel on loopback and put a trusted HTTPS reverse proxy in front of only `/api/voice/check`, `/api/voice/session` and `/api/voice/end`. Use a valid TLS certificate, request rate limiting and a persistent writable OS user data directory. Set `MANDARIN_ANDROID_VOICE=1` on the server to allow the Capacitor HTTPS localhost origin; set a randomly generated access token of at least 32 characters and the existing API key/model/daily limit environment variables. Keep the text tutor disabled unless needed. The token is entered in the app and held in memory, not compiled into the APK. This is a shared-secret single-user preview, not production multi-user authentication. Do not expose the unproxied service. Build after configuring the public origin and test the connection, microphone permission, bilingual cards, hangup and quota with a single explicitly authorized session. No cloud resources have been provisioned and no paid API requests have been made.

### CosyVoice and mobile redesign (issue #5)

The adult UI now uses five bottom navigation sections (Today, Learn, Chat, Drive, Progress), full-width activity menus, larger pinyin and touch targets. Learn > Voice check provides isolated numbers and phrases with normal and slow playback and identifies the bundled voice engine. Existing profiles and tracing progress are retained.

The [CosyVoice Android candidate workflow](https://github.com/luke1conroy/KidsTracing/actions/workflows/cosyvoice-preview.yml) generates a separate offline pack with built-in Mandarin female/male and English female speakers from the Apache-2.0-labelled CosyVoice-300M-SFT model (https://huggingface.co/FunAudioLLM/CosyVoice-300M-SFT). No reference recordings, paid APIs or voice cloning are required. The candidate pack takes precedence over original Chinese clips, including numbers in children's tracing; original files remain unchanged. The workflow uploads pronunciation review MP3s and a manifest before generating the full APK. Verify the isolated numbers, tones and dialogue with a native speaker before treating this as approved teaching audio. Model and dependency licensing must be reviewed before public distribution. The ordinary validation workflow still builds the original voice preview; only the separately named CosyVoice candidate artifact contains the replacement recordings. First generation can take a long time on CPU; successful packs are cached. No new CosyVoice APK link until the artifact is verified. Live AI tutor deployment remains separate.

#### Connection preflight (no provider charge)

Before starting a live session, enter the trusted HTTPS origin and access token in Live tutor, then select **Check tutor connection (no API charge)**. The authenticated POST `/api/voice/check` verifies backend reachability and local voice configuration without recording audio, contacting OpenAI or reserving a session. Proxy the check route and its CORS preflight along with the session and end routes. A successful check does not verify provider credentials, remaining quota, microphone permissions or real-time audio. For the first actual session, use the existing five-minute limit and an explicitly authorised daily allowance of one. No cloud deployment is performed by this check.

- [Progress export and restore](docs/PROGRESS-BACKUP.md) and [preview signing / safe upgrades](docs/PREVIEW-SIGNING-AND-BACKUP.md)
