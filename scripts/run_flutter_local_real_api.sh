#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FLUTTER_BIN="$ROOT_DIR/.flutter-sdk/bin/flutter"
SERVER_ENTRY="$ROOT_DIR/flutter_api_mock_server.js"
PORT="${PORT:-8091}"
STATE_FILE="${MOBILE_API_STATE_FILE:-$ROOT_DIR/.tmp/mobile_api_state.json}"
DRIVER="${MOBILE_API_DRIVER:-mock}"
HTTP_BASE_URL="${MOBILE_API_HTTP_BASE_URL:-}"
HTTP_AUTH_BEARER="${MOBILE_API_HTTP_AUTH_BEARER:-}"
HTTP_TIMEOUT_MS="${MOBILE_API_HTTP_TIMEOUT_MS:-}"
HTTP_EXTRA_HEADERS="${MOBILE_API_HTTP_EXTRA_HEADERS:-}"

export PATH="$ROOT_DIR/.toolbin:/usr/bin:/bin:/usr/sbin:/sbin:/opt/tiger/miniconda3/bin"
export http_proxy="${http_proxy:-http://sys-proxy-rd-relay.byted.org:8118}"
export https_proxy="${https_proxy:-http://sys-proxy-rd-relay.byted.org:8118}"
export no_proxy="${no_proxy:-byted.org,127.0.0.1,localhost}"

usage() {
  cat <<'EOF'
Usage:
  scripts/run_flutter_local_real_api.sh server
  scripts/run_flutter_local_real_api.sh linux
  scripts/run_flutter_local_real_api.sh analyze

Commands:
  server   Start the local /v1/... mock API server on PORT (default: 8091)
  linux    Run flutter_app in real-API mode against http://127.0.0.1:$PORT
  analyze  Run flutter analyze in flutter_app

Environment:
  MOBILE_API_DRIVER      Gateway provider driver (default: mock)
  MOBILE_API_STATE_FILE  Optional JSON state file for persistent local API data
  MOBILE_API_SNAPSHOT_FILE  Snapshot JSON file when MOBILE_API_DRIVER=snapshot
  MOBILE_API_HTTP_BASE_URL  Upstream mobile API base URL when MOBILE_API_DRIVER=http
  MOBILE_API_HTTP_AUTH_BEARER  Optional bearer token for upstream HTTP provider
  MOBILE_API_HTTP_TIMEOUT_MS   Optional upstream timeout in milliseconds
  MOBILE_API_HTTP_EXTRA_HEADERS  Optional JSON object of extra upstream headers
EOF
}

if [[ $# -lt 1 ]]; then
  usage
  exit 1
fi

case "$1" in
  server)
    MOBILE_API_DRIVER="$DRIVER" \
    MOBILE_API_STATE_FILE="$STATE_FILE" \
    MOBILE_API_HTTP_BASE_URL="$HTTP_BASE_URL" \
    MOBILE_API_HTTP_AUTH_BEARER="$HTTP_AUTH_BEARER" \
    MOBILE_API_HTTP_TIMEOUT_MS="$HTTP_TIMEOUT_MS" \
    MOBILE_API_HTTP_EXTRA_HEADERS="$HTTP_EXTRA_HEADERS" \
    PORT="$PORT" \
    node "$SERVER_ENTRY"
    ;;
  linux)
    cd "$ROOT_DIR/flutter_app"
    "$FLUTTER_BIN" run -d linux \
      --dart-define=USE_MOCK_REPOSITORY=false \
      --dart-define=API_BASE_URL="http://127.0.0.1:$PORT"
    ;;
  analyze)
    cd "$ROOT_DIR/flutter_app"
    "$FLUTTER_BIN" analyze
    ;;
  *)
    usage
    exit 1
    ;;
esac
