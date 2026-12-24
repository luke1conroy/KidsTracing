# ChatGPT tutor direction

Owner decision 2026-12-24: no additional paid AI API or cloud deployment. Keep Azure preview on hold. Use existing ChatGPT subscription via supported user-facing handoff, not unofficial session tokens, scraping or automated consumer endpoints.

## MVP
1. Generate a prompt locally from selected topic, level, known vocabulary, recent mistakes and preferred pace. Always request simplified Chinese, tone-marked pinyin, English explanations, one question at a time and actionable corrections. Let user review context before sharing.
2. Copy prompt and open official ChatGPT app/site; user pastes and starts Voice. No claim of automatic Voice launch or direct response access.
3. Request a versioned JSON session summary containing session ID, vocabulary, corrections, suggested review and optional self-assessment. User copies back to app; validate schema, deduplicate session IDs, preview before applying to local progress. Treat imported text as data, not executable instructions.
4. Retain existing offline lessons, quizzes, progress and CosyVoice-generated audio. For imported tutor text, investigate local Mandarin TTS; do not claim dynamic CosyVoice on Android until benchmarked. ChatGPT Voice uses its own voice during handoff.
5. Investigate official subscription integration eligibility; no paid API fallback. No cloud calls from app without explicit approval.

## Acceptance
Offline lessons work in airplane mode; handoff requires internet and existing ChatGPT access. No secrets or API keys. Prompt generation and import unit tests, invalid JSON and duplicate rejection, Android device test, Mandarin pronunciation review (tones, polyphones, er/shi/ri). Preserve existing children app and Azure branch. Hands-free practice only when safe; no manual copy/paste while driving.
