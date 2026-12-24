# Mandarin tutor — deployment on hold

Status: 24 December 2026. Owner requests no new spending. Do not start Azure builds, deploy replicas, enable paid provider calls or configure automatic deployment until explicit approval. Documentation-only changes are permitted; avoid unnecessary CI runs.

## Completed
- Existing resource group rg-feecheck-staging, environment env-feecheck-staging and Basic registry acrfeecheckstaging26 verified. Registry was empty; FeeCheck uses the Azure quickstart image. Preserve FeeCheck unchanged.
- Standard LRS storage stmandarinlab26 and SMB share mandarin-state created; environment mount mandarin-state confirmed via CLI.
- Docker tutor/proxy build and security smoke test passed at e91351bab165ecdc979afc296b1d4491f59959f9: https://github.com/luke1conroy/KidsTracing/actions/runs/51561782914
- Cloud Shell cloned and pulled that tested commit. Ephemeral shell may need cloning again.

## Remaining (not authorized to execute)
- Check whether any ACR builds were started by owner; no successful Azure builds confirmed. Review actual existing Azure costs and budget alerts; existing registry/storage may incur charges even on hold.
- Compare offline/local options and cheaper voice models; verify current provider pricing and estimate total cost before approval. Plus does not cover custom API calls.
- Update deployment instructions to use separate mandarin-tutor-staging app, never replace FeeCheck. Verify external ingress availability, least-privilege registry pull identity, and Azure Files marker and writable mount for non-root app user.
- After explicit Azure cost approval only: publish versioned tutor and proxy images, deploy HTTPS ingress on proxy port 8080, single replica for pilot cleanup timer, mount /state, set XDG_DATA_HOME=/state, configure random token secret. Keep MANDARIN_TUTOR_DAILY_LIMIT=0 and MANDARIN_REALTIME_DAILY_LIMIT=0; no provider key until separately approved.
- Verify remote auth rejection, disabled calls, exact Android CORS, private text endpoints, persistent state and health. Verify phone connectivity without provider calls.
- Only after explicit provider cost approval: configure separate project key, usage controls, one five-minute pilot, verify hangup/expiry/quota, measure actual cost and reset limit to zero. Provider budgets may be alerts rather than hard caps; do not promise a guaranteed spending ceiling.
- Configure gated CI/CD only after approval; no unattended paid deployments. Document rollback and cleanup of new app without affecting FeeCheck.

## Current decision
Pause cloud deployment. Continue using existing offline app features where available; local live AI also requires paid API usage unless replaced by a free/local provider. Do not delete existing shared resources without owner approval. If ACR build commands have not been executed, do not run them.
