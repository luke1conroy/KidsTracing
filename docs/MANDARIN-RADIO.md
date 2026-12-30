# Mandarin Radio — experimental personal learning slice

Based on the five-minute lesson and backup source at `a7da66ff48bb77a27fd4081ddcc194627a2c7485`. This branch is separate from main and from the accepted voice experiment. Android CI/build and real-phone listening/latency/USB migration must be checked before release.

## Use it

* Choose a learner and tap **Radio** in the bottom navigation. An offline playlist is available without signing in.
* Choose a topic or select **My local interests and settings**. Interests are initially empty for every learner. Pick your own interest topics, level, optional custom topic, and optional names of owned miniatures; Surprise chooses from your selected interests. You can also choose any topic directly.
* Offline examples include a family/everyday mission, shopping, local town conversation, fictional football/rugby match descriptions, miniature painting and a hypothetical tabletop team. **These are sample lessons, not current news, current game rules or legal points lists.** Offline revision reuses up to three known curriculum words from that learner’s missed vocabulary/voice-checkpoint entries, when a verified local pinyin and English meaning exists; unknown terms are not guessed.
* Play short Mandarin text, English meaning and keyword glosses. Next/Previous, Repeat story, Slower, Pause and Stop are local controls: no additional ChatGPT request. Pause/replay starts the current story again. Normal playback advances until the playlist is exhausted. No quiz or reply is required. The optional hidden comprehension question and self-rated real-life mission are for stationary practice.
* Where the local speech plugin is available, a stationary learner can tap Voice command while paused, then say "next", "previous", "repeat", "slower", "play" or "stop" (or the supported Chinese equivalents). The command is local, one-shot and only enabled between audio playback runs. This is **not continuous listening or voice barge-in**. Configure before driving, listen passively, do not handle the phone while driving. The preview pauses when the app is hidden; physical Bluetooth, screen lock and background behavior are not verified.
* Mandarin synthesis uses the bundled local Kokoro engine where installed; otherwise existing offline device voices/bundled clips, never a cloud speech API. English meanings use the existing offline English voice or bundled local Kokoro English speaker. Replay/speed changes re-synthesize locally. No music, protected recordings or new paid voice service is added.

## Preparing an updated playlist

The source app uses the existing native ChatGPT plan-authorized text response bridge. Radio requires verified sign-in, a discovered eligible Instant model (preferred) or an explicitly selected eligible GPT-6.2 Sol Low alternative, user-confirmed app limit below 100% and credits off, plus per-playlist consent. Sol Low uses shared plan allowance; it is not unlimited Instant. It never substitutes automatically and is reset on discovery or disconnect. No Astra/Terra/Luna fallback. The account model catalogue is authoritative; a familiar model in normal ChatGPT may not appear in the app's account-specific list. See [OpenAI model discovery](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) and [usage controls](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites). Offline samples remain available without any model or account. A radio request sends only chosen topic/level, selected custom topic or model list if relevant, or a short user-written news summary and date; it never sends the source URL, profile name, other learners, raw audio, OAuth credentials, complete article or unrelated progress. The local app makes one request with bounded JSON input/output, no automatic retry/fallback, no automatic refresh, no web/tool call, no extra inference during playback or comprehension. A failed/malformed/expired connection leaves offline material available. Transport token numbers are shown only if returned and validated; no euro-cost inference.

### Real news is source-grounded, not automatically current

The current text-only plan connection does not establish access to a browsing/news tool. In this first slice the learner enters a plain public HTTPS link, valid nonfuture publication date and up to 280 characters of their own factual summary. The app does not fetch the link, verify the source or scrape an article. The single resulting language card is labeled **Learner-supplied source · unverified**, with the learner's date and link. The prompt prohibits additional news claims and invented match outcomes; the app validates structure, but cannot independently verify AI paraphrases. No actual current news is claimed for hypothetical hobby or offline samples.

An automatic free feed is a follow-up, not part of this branch. Research checked RTÉ's [RSS terms](https://www.rte.ie/sport/gaa/2007/0611/218874-termsandconditions/) (personal and noncommercial use permitted subject to terms; commercial use requires agreement) and BBC's [sport feed documentation](https://support.bbc.co.uk/platform/feeds/SportFeeds.htm) (feeds under feed terms; historical URLs). No exact modern endpoint, on-device accessibility or applicable redistribution license was verified for this branch. Before adding an automatic feed: confirm exact official HTTPS endpoints and applicable personal-use terms, never scrape arbitrary URLs, avoid full article text/paywalled content, preserve source/date and attribution, require user opt-in, make source text data (not instructions), offer correction or rejection, and keep public/team distribution licensing separate. Warhammer 40K discussion remains hypothetical unless supplied with reliable current source facts; no claim to current official points.

## Persistence and architecture

The radio screen is a dedicated React/TypeScript component connected to the same Capacitor/native speech and guarded response transport as the successful tutor. Local `mandarinlab:radio:v1:<learner>` stores versioned selected interests, level, optional text interests/roster and self-rated completed offline missions only. It is included in the existing backup allowlist and validated before restore. Source facts, generated playlists, transcripts, audio and tokens are session-only and not in backup. Keep the existing installation until data backup and signing migration are verified; no claim of recovering deleted data. Main and previous lesson modes are unchanged.

```mermaid
flowchart TD
 Learner --> Radio[Radio screen]
 Radio --> Prefs[Per-learner local preferences]
 Prefs --> Backup[Versioned allowlisted backup]
 Radio --> Starter[Offline samples + missed curriculum words]
 Radio --> Guard{Explicit consent + eligible Instant or manual Sol Low + credit protection}
 Guard --> Native[Existing guarded native text bridge]
 Native --> Text[Validated short playlist]
 Starter --> Player[Serial local player]
 Text --> Player
 Player --> Kokoro[Local Kokoro / offline TTS]
 Player --> Controls[Next, repeat, slow, pause, stop]
```

Tests cover preference isolation/backup, source validation, gated one-call request and no retries, current-news/hypothetical distinction, selected-data minimization, bounded response schema, offline/review local content, cancellation/supersession during playback, and structural entry point wiring. No live account or paid provider requests occur in tests. Physical speaker/recognizer/phone interaction still requires acceptance.

## Simple player and local voice diagnosis

Tap **Play offline story** at the top. Account connection, topic preferences and generated stories remain optional and collapsed. The first Mandarin phrase is synthesized locally before the English engine is checked; unavailable English is skipped without stopping Mandarin. A failed Kokoro initialization may use an installed verified local Mandarin voice, but ambiguous speech failure is not retried. The status shows preparation, language/engine, completed segment count and errors. The local Mandarin-only test uses 你好; no network or AI requests. Account-model discovery only begins when the optional online setup is opened. Phone audio routing/volume, Bluetooth and time-to-first-speech need physical phone testing.

## Source Radio preview (supersedes earlier hypothetical/paste-only online path)
One explicit Add new stories press sends one plan-authorized request with only fixed native `web_search` on the separate Radio bridge. No API key, automatic retry, offscreen fetch or model fallback. OpenAI's [plan-sharing preview](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) permits web search subject to account/model policy; [Responses web search](https://developers.openai.com/api/docs/guides/tools-web-search?api-mode=responses) documents completed tool output and URL citations. The app requires completed search and native citation evidence and exact HTTPS URL match for each story; it cannot independently verify every AI paraphrase or claimed date. A denied tool, invalid output or missing citations adds nothing. Hosted search may call more than once within that request and use plan allowance; app limit <100% and credits off are confirmed once per connected model. Saved queue max 60, per profile, explicit deletion only, included in backup. Playback remains local. Offline samples are separate. Voice commands remain manual while parked between stories; no continuous mic or driving interaction. Physical device and live account policy still untested.
