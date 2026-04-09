# Mobile Gateway Remote Setup

## Purpose

This document explains how to point the local mobile gateway bridge at a real remote `/v1/...` backend.

Use this when:

- the Flutter app should stop talking to local mock data
- you want the local bridge to proxy into a remote API host
- the remote API requires bearer auth or extra headers

---

## Supported Driver

The bridge entrypoint is:

- `flutter_api_mock_server.js`

For remote use, set:

- `MOBILE_API_DRIVER=http`

The bridge will then proxy these routes upstream:

- `GET /v1/items`
- `GET /v1/items/:itemId`
- `POST /v1/items`
- `POST /v1/items/:itemId/decision`
- `GET /v1/savings/summary`
- `GET /v1/savings/events`

---

## Required Environment

At minimum:

```bash
export MOBILE_API_DRIVER=http
export MOBILE_API_HTTP_BASE_URL="https://your-mobile-api.example.com"
```

Optional auth and transport settings:

```bash
export MOBILE_API_HTTP_AUTH_BEARER="your-token"
export MOBILE_API_HTTP_TIMEOUT_MS=15000
export MOBILE_API_HTTP_EXTRA_HEADERS='{"X-Env":"staging","X-App":"cooldown-box"}'
```

Optional local bridge port:

```bash
export PORT=8091
```

---

## Start The Bridge

Use the repo helper:

```bash
export MOBILE_API_DRIVER=http
export MOBILE_API_HTTP_BASE_URL="https://your-mobile-api.example.com"
export MOBILE_API_HTTP_AUTH_BEARER="your-token"
scripts/run_flutter_local_real_api.sh server
```

Or load a checked-in env file:

```bash
scripts/run_mobile_gateway_remote.sh MOBILE_GATEWAY_REMOTE_ENV.example
```

Or run the server directly:

```bash
export MOBILE_API_DRIVER=http
export MOBILE_API_HTTP_BASE_URL="https://your-mobile-api.example.com"
export MOBILE_API_HTTP_AUTH_BEARER="your-token"
export PORT=8091
node flutter_api_mock_server.js
```

---

## Verify The Bridge

Health check:

```bash
curl --noproxy '*' -s http://127.0.0.1:8091/health
```

Or run the bundled smoke check:

```bash
PORT=8091 scripts/check_mobile_gateway_bridge.sh
```

Expected shape:

```json
{
  "success": true,
  "data": {
    "ok": true,
    "mode": "mobile_gateway",
    "provider": {
      "driver": "http",
      "persistence": {
        "type": "http",
        "baseUrl": "https://your-mobile-api.example.com",
        "writable": true,
        "authMode": "bearer"
      }
    }
  }
}
```

Read path:

```bash
curl --noproxy '*' -s http://127.0.0.1:8091/v1/items
curl --noproxy '*' -s http://127.0.0.1:8091/v1/savings/summary
```

Write path:

```bash
curl --noproxy '*' -s -X POST http://127.0.0.1:8091/v1/items \
  -H 'Content-Type: application/json' \
  -d '{"title":"测试商品","price":199,"desireLevel":3,"cooldownDays":4,"questionAnswers":[{"answerText":"a"},{"answerText":"b"},{"answerText":"c"}]}'
```

---

## Run Flutter Against The Bridge

```bash
cd flutter_app
../.flutter-sdk/bin/flutter run \
  --dart-define=USE_MOCK_REPOSITORY=false \
  --dart-define=API_BASE_URL=http://127.0.0.1:8091
```

In the Flutter settings page, confirm:

- `数据模式` shows real API
- `网关模式` shows `mobile_gateway`
- `Provider` shows `http`
- `可写状态` shows writable

---

## Common Failures

`/health` says `driver: mock`

- `MOBILE_API_DRIVER` was not set to `http`

`/health` shows `driver: http` but requests fail

- `MOBILE_API_HTTP_BASE_URL` is wrong
- the remote host is not reachable from the current machine
- the upstream service does not implement the `/v1/...` contract

Reads work but writes fail

- the upstream service rejects `POST /v1/items` or `POST /v1/items/:id/decision`
- auth is missing for write operations
- the remote backend contract differs from [`MOBILE_API_SPEC.md`](./MOBILE_API_SPEC.md)

Auth still fails after adding bearer token

- the remote API needs a custom header in `MOBILE_API_HTTP_EXTRA_HEADERS`
- the token format is not `Bearer <token>`

---

## Recommended Rollout Order

1. Start the bridge in `http` mode.
2. Validate `/health`.
3. Validate `GET /v1/items`.
4. Validate `GET /v1/savings/summary`.
5. Validate create and decision writes.
6. Run Flutter against the bridge.
7. Confirm the Flutter settings page shows the expected provider info.
