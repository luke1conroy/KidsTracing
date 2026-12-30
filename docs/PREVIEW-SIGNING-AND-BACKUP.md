# Android preview signing and data protection

The preview package is `ie.kidstracing.mandarinpreview`. Android requires a matching signing certificate for an in-place update. CI's fresh debug keystore is not durable, so successive builds may require an uninstall and lose WebView local storage. Do not uninstall the current app until a verified backup exists. The new app exports progress through the system document picker to Documents (not an app-private directory); restore previews content and confirms replacement. See [progress backup](PROGRESS-BACKUP.md). Earlier APKs lacking this feature need a one-time migration before uninstall: if the installed preview is debuggable and the owner explicitly approves USB debugging/allowlisted local-storage inspection, export only the documented learning data. Test the export and safely retain it outside the app; do not copy credentials, recordings or all private app data. Recovery of previously deleted data is not promised.

## Durable preview certificate (optional owner-controlled setup)

The validation workflow supports an owner-held, durable Android signing keystore. Keep a safe independent backup of the private key and passwords, never commit them. The repository owner securely configures GitHub Actions secrets named `MANDARIN_PREVIEW_KEYSTORE_B64`, `MANDARIN_PREVIEW_STORE_PASSWORD`, `MANDARIN_PREVIEW_KEY_ALIAS`, and `MANDARIN_PREVIEW_KEY_PASSWORD`. The workflow decodes the base64 keystore into the runner's private temporary directory and signs the preview debug variant with it; no credential values are printed and the temporary file is cleaned up. CI emits the public certificate fingerprint using apksigner. Without secrets, it explicitly emits a warning and uses the ephemeral runner debug certificate. This change does not create, expose or provision keys and does not guarantee an upgrade from earlier debug-signed APKs. Verify the old versus new certificate before distribution; a one-time backup and restore may still be necessary. Never use a public or deterministic private key as an upgrade workaround.

After stable signing is configured, install an update without uninstalling; verify the profile, XP and scores remain. Even then, regularly export a backup before major updates. A physical-device restore test is still required: use an expendable profile in the first test, export to Documents, check the file exists, and verify an import restores progress without importing account credentials.


## One-time export from a legacy debug preview (developer-only, opt-in)

This is a possible recovery path **only if the old preview is still installed and its WebView permits debugging**. It has not been verified on the learner's phone. Do not uninstall, clear storage, extract the app's entire private directory, or enable broad access just to update. With the phone owner's separate approval and physical control:

1. On a trusted Windows or other computer, connect the unlocked phone via USB. Enable USB debugging only for this operation, verify the device prompt and the specific preview, and open the existing Mandarin Lab app.
2. In Chrome on the trusted computer use `chrome://inspect/#devices`. Identify only the Mandarin preview WebView. Confirm the inspector's visible UI is Mandarin Lab and that the package/device is the intended one. If it is unavailable or ambiguous, stop. Do not inspect unrelated WebViews.
3. In the **confirmed app WebView's** console, use the allowlist below to produce only the progress JSON. It never writes to the app or copies account/session keys.

```js
(() => {
  const profile = '(?:default|p-[a-z0-9-]{1,100})';
  const suffix = '(?:Beginner|Elementary|Intermediate)';
  const ns = [
    'profiles:v1',
    '(?:reviews|skills):v1(?::' + profile + ')?',
    '(?:game|rewards|daily|tone-errors|grammar-errors|missed-replies|speaking-rating|voice-practice|voice-checkpoints):v1:' + profile,
    'quiz-misses:v1:' + profile + '(?::(?:schedule|results))?',
    'live-corrections:v1:' + profile,
    'conversation-history:v1:' + profile + '(?::(?:difficulty|level:' + suffix + '))?',
    'chatgpt:v1:' + profile + '(?::(?:revision|level|topic|minutes))?'
  ];
  const allowed = new RegExp('^mandarinlab:(?:' + ns.join('|') + ')$');
  const entries = Object.create(null);
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key === 'kidstracing:completed:v1' || allowed.test(key)) {
      entries[key] = localStorage.getItem(key);
    }
  }
  if (!Object.keys(entries).length) throw new Error('No allowlisted progress found: stop, do not uninstall.');
  const backup = JSON.stringify({format:'mandarinlab-progress-backup', version:1,
    createdAt:new Date().toISOString(), entries});
  if (new TextEncoder().encode(backup).length > 5 * 1024 * 1024)
    throw new Error('Progress export exceeds backup cap: stop, do not uninstall.');
  // Chrome DevTools helper copies only this explicit allowlisted payload.
  copy(backup);
  return Object.keys(entries).length + ' progress records copied to the trusted computer clipboard.';
})()
```

4. Paste into a new private local text file (UTF-8) named `Mandarin-Lab-legacy-progress.json`. Check the file is nonempty and valid JSON without exposing its contents unnecessarily. Validate this file with the new app's pure backup parser before any uninstall; if validation fails, keep the old app and original file and investigate. The file is not encrypted. Clear the clipboard afterward and store the backup privately.
5. Turn off USB debugging/revoke debugging access afterward. If the certificate does not match, only after verifying the backup and getting the owner's approval for replacement should the old app be removed. Restore from the saved file through the new app's document picker; verify profile, progress and XP before discarding the backup. If the old WebView isn't debuggable, no data is accessible through this method; do not suggest broad phone access as a workaround.

## Verified signature comparison (30 Dec 2026)

- Prior supplied graded-voice APK `36778ed`: certificate SHA-256 `745cff618d4f6f91c7dff4a3b636238b8c348d645d06c745796de9dbc0e2ca78` (APK v2 certificate read from the exact digest-verified previous Library file).
- New five-minute APK `9500136`: certificate SHA-256 `a8f817e988ab321ca607f4b8c73ea0ccec001b0f128e79084d3434a69fc0db07` (SDK signer verification, matched independently extracted certificate). CI reported durable key secrets not configured.

These APKs cannot upgrade over one another in place under Android's matching certificate rule. The actual installed phone certificate has not been inspected. Keep the existing app installed until the verified backup/migration path is ready. This comparison does not expose a private key or user data.
