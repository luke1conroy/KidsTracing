# Azure single-user voice tutor deployment preview

This is a preparation branch, not a deployed service. It repurposes only the selected unused FeeCheck Container App after the owner confirms the live Azure inventory. Preserve the FeeCheck repository, data, database, and registry images. Do not delete the resource group, registry, storage, or databases. No Azure resource or provider API call is created by this document.

## Architecture

Android (existing Live tutor connection settings) -> Azure Container Apps HTTPS ingress (port 8080) -> nginx proxy -> .NET tutor on loopback port 5088 -> OpenAI Realtime API. Both containers belong to the same replica. The server requires the Android origin, access token, persistent state and explicit daily allowance. Only voice check/session/end and a health probe are reachable through nginx. Text tutor is disabled and not proxied.

## 1. Build & smoke test before touching Azure

From the repository root with Docker available:

```bash
docker build --target tutor -f deploy/azure/Dockerfile -t mandarin-tutor:preview .
docker build --target proxy -f deploy/azure/Dockerfile -t mandarin-proxy:preview .
docker volume create mandarin-preview-state
docker run --rm --user 0 --entrypoint /bin/sh -v mandarin-preview-state:/state mandarin-tutor:preview -c 'chown app:app /state && touch /state/.mandarin-tutor-volume'
docker run -d --name mandarin-tutor-preview -p 127.0.0.1:8080:8080 \
  -v mandarin-preview-state:/state \
  -e MANDARIN_TUTOR_TOKEN=local-test-token-not-a-real-credential-1234 \
  mandarin-tutor:preview
docker run -d --name mandarin-proxy-preview --network container:mandarin-tutor-preview mandarin-proxy:preview
curl -fsS http://127.0.0.1:8080/health
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8080/api/voice/check
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'Authorization: Bearer local-test-token-not-a-real-credential-1234' http://127.0.0.1:8080/api/voice/check
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8080/api/tutor
curl -i -X OPTIONS -H 'Origin: https://localhost' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: authorization,content-type' http://127.0.0.1:8080/api/voice/check
docker exec mandarin-proxy-preview nginx -t
```

Expected: healthy HTTP 200; unauthenticated 401; authenticated but disabled 503; text tutor 404; valid Android preflight with matching CORS response; nginx syntax valid. Verify an unapproved origin gets no allowed-origin header, and the health endpoint fails if the tutor stops. Check the tutor container's /state mount persists across a restart. Confirm a fresh start WITHOUT the marker or writable storage fails closed. Scan both images before publishing. Remove the two disposable preview containers after the test; retain local test volume only if needed. No real OpenAI key or provider call is needed.

## 2. Inspect the existing Azure resources, then build

Historical identifiers from FeeCheck setup, not currently verified: resource group rg-feecheck-staging; environment env-feecheck-staging; existing app feecheck-api-staging; registry acrfeecheckstaging26. Sign in, confirm the Azure subscription, resource group, current image, revision mode, replica count, ingress, identity, registry permission, and any mounted data. Record the current revision/image and non-secret settings for rollback. Never export secrets to chat or logs. If this app serves another still-needed workload, stop and clarify.

Use existing ACR with new repository/image tags for the two targets; don't overwrite FeeCheck tags. Build/push through approved local Docker or a narrowly scoped build pipeline after verifying permissions and cost. The previous FeeCheck read-only inspection identity does not authorize deployment. Do not change its roles blindly. Validate registry pull permission for the new image repositories without granting broad access.

## 3. Configure the reused app

- Same existing Consumption environment; same selected app, not an additional app. Two containers in one replica: tutor and proxy. Verify shared loopback.
- Dedicated writable persistent Azure Files share mounted at /state on tutor, not FeeCheck data. Provision marker .mandarin-tutor-volume on that share and verify the image's app user can write it. Set XDG_DATA_HOME=/state; confirm quota and active-call files actually land under /state/MandarinLab. Refuse activation if persistence fails. A new Azure storage resource may incur a charge, so check existing capacity and price before creating.
- Use single-revision mode, min and max replicas both 1 for the limited pilot, so the existing cleanup timer stays alive. Do not use parallel active revisions or scale to zero during live sessions. This deliberately costs some compute; check Azure pricing. Stop/disable the pilot when not testing, and verify any open provider call has ended first.
- HTTPS-only external ingress target 8080, never port 5088. Attach HTTP health probes to the proxy /health. Retain the previous revision/settings for rollback. No exposed database or public developer endpoint.
- Configure MANDARIN_ANDROID_VOICE=1, MANDARIN_TUTOR_DAILY_LIMIT=0, MANDARIN_REALTIME_DAILY_LIMIT=0 initially. Set a random high-entropy private access token via Azure secrets and a separate OpenAI project key as a secret reference. Do not paste credentials into chat, Git, images, public variables, or logs. Choose an available Realtime model via MANDARIN_REALTIME_MODEL.
- Before enabling calls, verify the disabled smoke tests remotely, including a rejected wrong/missing token, rejected text tutor, valid CORS only for https://localhost, and persistent state. Use an explicit Azure budget/alert; an alert is not a hard cap. OpenAI API billing is separate from ChatGPT Plus and Azure. Confirm a cost ceiling and model prices.

## 4. First phone test

The existing APK supports entering a trusted HTTPS endpoint at runtime; no rebuild solely for URL is required. In Live tutor connection settings, enter the HTTPS origin and private token. Only after authorization for one paid test session and confirmed persistence, set the voice daily allowance to 1. Check tutor connection (no provider call), then microphone consent, one conversation, bilingual cards, correction, explicit hangup and five-minute expiry. Confirm the provider call actually ended and the next request is refused by the daily quota. A local quota counts calls, not spend, and cannot guarantee costs if a provider or server fails. Return the allowance to 0 after the test and keep any unresolved active-call state. Don't claim live readiness until physical phone and provider lifecycle checks pass.

## Rollback

Disable new voice sessions and verify that the active call is ended, then restore the recorded previous application image/revision, ingress, scaling and secrets references without deleting state or altering FeeCheck data. Verify the previous app responds as expected. Keep the dedicated voice state if cleanup remains unresolved. Do not delete images or resources merely to reduce cost without separate scope confirmation.
