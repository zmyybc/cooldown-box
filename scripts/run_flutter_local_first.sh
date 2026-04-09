#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FLUTTER_BIN="$ROOT_DIR/.flutter-sdk/bin/flutter"
LOCAL_STORAGE_DRIVER="${LOCAL_STORAGE_DRIVER:-sqlite}"

export PATH="$ROOT_DIR/.toolbin:/usr/bin:/bin:/usr/sbin:/sbin:/opt/tiger/miniconda3/bin"
export http_proxy="${http_proxy:-http://sys-proxy-rd-relay.byted.org:8118}"
export https_proxy="${https_proxy:-http://sys-proxy-rd-relay.byted.org:8118}"
export no_proxy="${no_proxy:-byted.org,127.0.0.1,localhost}"

usage() {
  cat <<'EOF'
Usage:
  scripts/run_flutter_local_first.sh linux
  scripts/run_flutter_local_first.sh analyze

Commands:
  linux    Run flutter_app in local-first mode
  analyze  Run flutter analyze in flutter_app

Environment:
  LOCAL_STORAGE_DRIVER  Local persistence driver, defaults to sqlite
EOF
}

if [[ $# -lt 1 ]]; then
  usage
  exit 1
fi

case "$1" in
  linux)
    cd "$ROOT_DIR/flutter_app"
    "$FLUTTER_BIN" run -d linux \
      --dart-define=USE_MOCK_REPOSITORY=true \
      --dart-define=LOCAL_STORAGE_DRIVER="$LOCAL_STORAGE_DRIVER"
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
