# Native ChatGPT connection continuity

A verified native ChatGPT session is stored in the Android app's private
no-backup directory, encrypted and authenticated by an Android Keystore AES-256
GCM key. The record binds the verified subject, issuer and issued client ID to
a stable installation host ID. The file is atomically replaced and read back
before accepting a new rotating refresh token. Neither credentials nor the
installation ID are included in progress exports, WebView storage, build
artifacts, or diagnostic output. No tokens are exposed by Capacitor.

The app resumes the saved account after normal process exit or a same-package,
same-certificate update. A one-time new stable installation may need sign-in.
Android uninstallation/data clear or an unavailable Keystore key invalidates
this local record; a progress backup does **not** restore login credentials.

Foreground connection checks renew near expiry, using the existing issued
client ID on OpenAI's fixed OAuth endpoint. A single process-owned controller
serializes token renewal; the app never renews while a Radio background request
is running. Renewal does not generate lesson content or retry any model request.
A temporary network failure pauses requests and retains the encrypted renewable
session for a manual retry. A terminal refresh/identity/grant failure removes
the unusable token set and prompts for reauthorization. Reconnecting never
changes the previously validated subject or automatically enables paid usage.
The existing model discovery and explicit model/credit guards still apply.

Explicit sign-out cancels unfinished Radio work, removes local credentials and
attempts remote refresh-token revocation. Registration identity without tokens
may be retained for later sign-in. If remote revocation cannot be confirmed,
disconnect the app in ChatGPT Settings; no additional requests may use the
discarded session. If the device cannot confirm local token removal, clear the
app's data after exporting learner progress.

Validation uses only synthetic token responses and local RSA keys. Actual
Android Keystore restart/upgrade behavior, account renewal and server-side
revocation require a real-device user-authorized trial. The native connection
is a single active account in this preview; full multi-account picker support
is not added by this change.

Official references:
- [Registration and sign-in](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
- [Accounts and sessions](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions)
- [Token reference](https://developers.openai.com/siwc/token-sharing-open-source/token-reference)
- [OIDC discovery](https://auth.openai.com/.well-known/openid-configuration)
- [Android Keystore](https://developer.android.com/privacy-and-security/keystore)
