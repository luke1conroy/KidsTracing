# On-device Kokoro experiment (not a release)

This isolated branch uses the same [Kokoro v1.1 Mandarin model](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) already used for some prerecorded adult lessons, now directly in the Android app through the pinned [Sherpa-ONNX 2.0.4 Android AAR](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v2.0.4). Both archive digests are pinned in the build. No computer service, USB, Azure or paid voice API is used. It is an experiment, not yet proof of natural conversation or pronunciation. The full model makes this preview several hundred MB; do not uninstall the previous app or remove your learning data to try it. This preview uses the existing Mandarin Lab preview application ID. If Android rejects an upgrade due to signing, stop rather than uninstall.

## Evaluate without ChatGPT usage

In Chat, open **Try local Mandarin neural voices**. Select one of six Mandarin speakers and **Listen to example**. Repeat with the same speaker to compare cold vs warm speech-start delay. Audio is generated locally and deleted after playback. Try in airplane mode, without signing in; this verifies voice synthesis does not need a connection. Listen for tones, pacing and ease of comprehension (especially the third-tone sandhi and the question intonation). Aim for under two seconds to speech on warm runs, and a comfortably flowing conversation. If not, do not merge. A native Mandarin speaker's judgment matters more than a model score.

## Evaluate hands-free conversation

Reconnect to the internet, connect ChatGPT, verify the existing credit setting, explicitly consent to lesson-text transmission, and choose **Local Kokoro Mandarin** in Voice setup. Start the conversation. Listen, answer, and pause speaking. The local recognizer should transcribe the response, the app sends one authorised text turn, and the next Mandarin reply should speak without a button tap. The playback must finish before listening starts. Pause must stop the mic and speech, and the app must pause when backgrounded. Do not select this mode if the phone cannot load the model. If the chosen voice fails, the session pauses; choose another voice engine manually. No paid fallback.

## Go/no-go

1. Vicky or another fluent speaker approves tones and natural rhythm across common sentences.
2. Record warm voice-start delay and perceived end-to-end delay; test five to ten turns with no overlap, repeated sends or hands-on button presses.
3. Confirm voice works offline and the ChatGPT plan's app-credit settings remain protected. No Azure resource or metered audio service.
4. Check install size, memory, heat and battery on the actual device. This is intentionally a full-size model for feasibility, not a shipping package optimization.

Only then review the branch for merge and model-size/latency optimisation; do not merge automatically. Automated checks cannot confirm phone latency or pronunciation. App source is unchanged on main.
