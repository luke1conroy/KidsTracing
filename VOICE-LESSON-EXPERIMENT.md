# Voice-first Mandarin lesson (experimental phone build)

Physical testing of the first Kokoro build showed that speech output could work while Android's installed language recognizer could not listen. This experiment bundles streaming Chinese + English speech recognition to remove that dependency, uses the Kokoro voice by default, and opens Chat directly to a spoken lesson. The old guided/offline activities remain available under Other practice modes.

## Experience
- Sign in with the existing ChatGPT account and confirm purchased-credit protection and permission to send recognised lesson text. Discover the eligible model automatically after verified sign-in; there is no paid fallback.
- Pick a topic and level in the collapsible lesson settings if desired. Press Start voice lesson once. The recognizer warms up and microphone permission is checked before the first lesson request.
- Listen to the tutor, then answer in Mandarin or ask for help in English. A spoken reply finishes on a natural pause, sends once and plays the next short response automatically. The teacher follows the answer while pursuing the topic and gives correction/examples in the spoken response, not only written feedback.
- The current prompt, pinyin, translation and optional correction are on one voice screen with listening/speaking/thinking status, pause and end. The transcript and settings are secondary. A single additional local listening window on silence does not send an AI request. Backgrounding, pausing and ending stop microphone use; no microphone audio goes to the model provider. A session is explicitly bounded to 20 replies before continuing; it is turn-taking, not overlapping full-duplex/barging-in audio. Completed recognized exchanges can save a local lesson record and actual correction text, not a claim of pronunciation accuracy.
- The tiny bilingual ASR model uses the already pinned Sherpa Android runtime. The ARM-only preview excludes unused x86 native libraries. The source archive is checksum pinned. The model's actual upstream mixed Mandarin/English WAV is decoded in CI; this proves the selected ASR weights work on the CI CPU, not the physical Android mic, full latency, or live ChatGPT account session.

## Go/no-go on phone
1. Install preview without uninstalling the previous app; if Android rejects the update signature, stop to protect local progress. APK size is large because both models are bundled.
2. Open Chat, confirm allowance, press Start voice lesson. Microphone permission once. No separate Android Chinese language download, computer or Azure needed.
3. Speak a short Chinese reply, pause, and confirm the teacher responds to its meaning and asks a relevant follow-up; ask a question in English and see whether the tutor provides Chinese learning help. Repeat five turns without pressing Send/Resume.
4. Check pronunciation and warm handoff speed with a native speaker. Pause/end must stop listening. Test interruption by leaving the app; do not call it full-duplex voice yet.
5. The backend uses the existing ChatGPT plan bridge, no new API key or Azure spend. Verify actual device account eligibility and credit protection without disabling safeguards. Keep main unchanged until the user accepts quality, latency and cost.

Source [small bilingual Zipformer](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/online-transducer/zipformer-transducer-models.html), Sherpa-ONNX v2.0.4. No model file, credential, or learner audio committed to Git.
