# Xima / AntSK Core Flow Runbook

## Scope

This runbook covers the shared verification path for the current Director core flow on:

- `https://api.antsk.cn`
- `https://rebuild.xima.ai`

It is meant to confirm:

- the app boots locally
- endpoint and key configuration work from the shared `/account` flow
- `models` and `chat` are reachable by direct API
- L2 account-center checks are reproducible
- L3 creative-path behavior can be attributed cleanly to platform capability or product flow

Do not commit API keys, paste them into docs, or capture them in screenshots.

## Environment

Run these commands from the project root:

```bash
npm install
npm run dev -- --host 127.0.0.1 --port 3000
Open: http://127.0.0.1:3000
```

## Credentials

Set keys locally only:

```bash
read -s ANTSK_API_KEY
export ANTSK_API_KEY
read -s XIMA_API_KEY
export XIMA_API_KEY
```

Never commit keys. Never paste keys into docs. Never paste keys into screenshots.

## Baseline Checks

Run the baseline checks before platform-specific validation:

```bash
node --test tests/brandPlatformConfig.test.ts tests/currentPlatformService.test.ts tests/newApiProxyCore.test.mjs tests/tokenKeyAvailability.test.mjs
npm run build
```

## AntSK Sequence

1. Open `/account`.
2. Switch the endpoint to `https://api.antsk.cn`.
3. Save the AntSK key through onboarding or model config.
4. Validate `/v1/models` and `/v1/chat/completions` by direct API.
5. Run the L2 account-center checks.
6. Run the L3 creative path and capture evidence.

### AntSK Direct API Commands

```bash
curl -sS https://api.antsk.cn/v1/models \
  -H "Authorization: Bearer $ANTSK_API_KEY"

curl -sS https://api.antsk.cn/v1/chat/completions \
  -H "Authorization: Bearer $ANTSK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.4",
    "messages": [
      { "role": "user", "content": "Return only OK" }
    ]
  }'
```

## Xima Sequence

1. Reset the endpoint to `https://rebuild.xima.ai`.
2. Save the Xima key.
3. Validate endpoint, session, and chat by direct API.
   - Session validation goes through the local proxy because the session is browser-local.
   - The local proxy stores the session in the `bigbanana_new_api_sid` cookie.
   - You must authenticate with `/api/new-api/session/login` before calling `/api/new-api/session`.
4. Run the L2 account-center checks.
5. Run the L3 text path.
6. Confirm image/video blockers and capture evidence for the failure mode.

## Direct API Commands

Use the same local checklist for both platforms.

### AntSK

```bash
curl -sS https://api.antsk.cn/v1/models \
  -H "Authorization: Bearer $ANTSK_API_KEY"

curl -sS https://api.antsk.cn/v1/chat/completions \
  -H "Authorization: Bearer $ANTSK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.4",
    "messages": [
      { "role": "user", "content": "Return only OK" }
    ]
  }'
```

### Xima

```bash
curl -sS https://rebuild.xima.ai/v1/models \
  -H "Authorization: Bearer $XIMA_API_KEY"

curl -sS https://rebuild.xima.ai/v1/chat/completions \
  -H "Authorization: Bearer $XIMA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "azure/gpt-5.4",
    "messages": [
      { "role": "user", "content": "Return only OK" }
    ]
  }'
```

### Xima Session via Local Proxy

```bash
read -p "Xima username: " XIMA_USERNAME
read -s -p "Xima password: " XIMA_PASSWORD
printf '\n'

curl -sS -c /tmp/xima-session.cookies -b /tmp/xima-session.cookies \
  -X POST "http://127.0.0.1:3000/api/new-api/session/login" \
  -H "Content-Type: application/json" \
  -d "{
    \"endpoint\": \"https://rebuild.xima.ai\",
    \"username\": \"${XIMA_USERNAME}\",
    \"password\": \"${XIMA_PASSWORD}\"
  }"

curl -sS -b /tmp/xima-session.cookies \
  "http://127.0.0.1:3000/api/new-api/session?endpoint=https%3A%2F%2Frebuild.xima.ai"
```

The proxy should set and reuse `bigbanana_new_api_sid` automatically. If the login response indicates 2FA is required, complete the local proxy 2FA flow before retrying the session check.

## Self-Review

- Keep the document runnable as a local checklist, not a policy memo.
- Keep all sensitive material out of the file, logs, screenshots, and commit history.
- Keep the sequence order stable so AntSK and Xima evidence stays comparable.
- Keep failure classification explicit: platform limit, config issue, or product issue.
