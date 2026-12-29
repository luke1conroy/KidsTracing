# Direct ChatGPT plan integration — local preview
Decision: preserve existing free handoff and offline tutor while developing official subscription-authorized direct text conversations. No Azure, API key, paid fallback or automatic provider calls.

Official references checked December 2026:
- https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt
- https://developers.openai.com/siwc/token-sharing-open-source/sign-in
- https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference
- https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites

The documented local-project route supports dynamic OAuth registration and eligible Responses requests. Android-specific operation must be verified; this does not establish access to Realtime or ChatGPT Voice audio or existing chats.

## Implemented foundation
- Pure request builder: explicit sharing permission, discovered model, bounded conversation, streaming and no response storage.
- Structured Mandarin, pinyin, translation and correction parser; fail closed on incomplete or failed inference.
- Tests for permission, model selection, usage limit, invalid response and interrupted stream.
- Existing Android workflow remains usable without signing in.

## Native token exchange foundation
- Bounded HTTPS authorization-code exchange and OpenAI signing-key retrieval. Redirects rejected, no API key or inference request, and the callback exchange is single-use.
- Auth0 JWT verification against the official signing keys, including issuer, issued client ID (audience), nonce, expiration and returning-account subject. The OAuth response must explicitly grant the plan scopes and the renewable session. Unverified results never become sessions.
- JVM regressions use simulated HTTPS and locally generated signing keys; the native classes are not yet installed in the Android app or available from the WebView.
- ChatGPT Plus usage is shared across connected apps; the owner must check their plan/credit limits in ChatGPT Settings → Usage and ensure paid credits cannot be consumed before the first live conversation. A plan sign-in does not guarantee unlimited free usage.

## Native implementation gates
1. Android native plugin: stable random host UUID, external browser OAuth with short-lived loopback listener bound exclusively to 127.0.0.1, PKCE S256, state and nonce; exact callback URI; retain issued client ID. Verify current Android browser callback compatibility. No consumer session scraping.
2. Integrate and validate the native token exchange and OIDC verification on Android. Store credentials using Android Keystore-backed encryption with backups excluded; never send tokens to WebView, logs or GitHub. Handle multi-account selection, sign-out/revocation, serialized token rotation, expiry and cancellation.
3. Native HTTPS transport to official model list and Responses endpoint. No API key, no automatic paid route, no requests until consent and a user action. Reject redirects and incomplete streams. Display usage management and quota errors; keep handoff fallback. Test with fake transport first.
4. Render structured responses in app, play bundled recordings or explicitly offline device Mandarin voice; separate voice quality testing. Later evaluate on-device speech recognition, explicitly offline only. Full duplex voice and CosyVoice synthesis remain unverified.
5. Owner signs in on phone and explicitly approves plan usage; one minimal test request, confirm subscription usage and no API billing before enabling conversation.

## Explicit Instant reply preview (29 December)

The candidate bridge now provides a guarded native response method for one requested text turn, after sign-in, discovery of an explicitly labelled Instant model, and the learner's confirmation that app credit use is disabled or limited below 100%. The app cannot independently verify the billing setting. No automatic retry, model upgrade, separate API key, Azure deployment or paid fallback. The learner explicitly presses Send; speech is transcribed locally (where Android speech data is available) and only the text is sent. Replies must be complete structured Mandarin/pinyin/English/correction objects, and use existing local audio when available. History is bounded and transient; this is not yet a persistent learning-session integration. If credit protection, entitlement or the Instant catalogue cannot be established, continue offline. Physical Android build, successful account callback, eligible Instant inference and audio playback still need verification; no provider call was made in development tests.
