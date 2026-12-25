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

## Native implementation gates
1. Android native plugin: stable random host UUID, external browser OAuth with short-lived loopback listener bound exclusively to 127.0.0.1, PKCE S256, state and nonce; exact callback URI; retain issued client ID. Verify current Android browser callback compatibility. No consumer session scraping.
2. Exchange code using documented OAuth endpoint. Verify JWT signature and issuer, audience, expiry and nonce; confirm granted plan scope and account identity. Store credentials using Android Keystore-backed encryption with backups excluded; never send tokens to WebView, logs or GitHub. Handle sign-out, token rotation, expiry and cancellation.
3. Native HTTPS transport to official model list and Responses endpoint. No API key, no automatic paid route, no requests until consent and a user action. Reject redirects and incomplete streams. Display usage management and quota errors; keep handoff fallback. Test with fake transport first.
4. Render structured responses in app, play bundled recordings or explicitly offline device Mandarin voice; separate voice quality testing. Later evaluate on-device speech recognition, explicitly offline only. Full duplex voice and CosyVoice synthesis remain unverified.
5. Owner signs in on phone and explicitly approves plan usage; one minimal test request, confirm subscription usage and no API billing before enabling conversation.
