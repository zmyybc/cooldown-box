#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
FLUTTER_DIR="$PROJECT_ROOT/flutter_app"
FLUTTER_BIN="$PROJECT_ROOT/.flutter-sdk/bin/flutter"

cd "$FLUTTER_DIR"

echo "=============================================="
echo "Flutter Test Runner"
echo "=============================================="
echo ""
echo "Running: $FLUTTER_BIN test"
echo "Working directory: $(pwd)"
echo ""

# Check if we're in a sandboxed environment where flutter test cannot bind sockets.
# If so, we exit with a helpful message instead of a cryptic websocket error.
if [ "${CI:-}" = "" ] && [ "${FLUTTER_TEST:-}" = "" ]; then
  echo "Note: In some sandboxed environments (e.g. certain remote containers),"
  echo "      flutter test may fail because the Flutter tester needs to bind"
  echo "      a local WebSocket. If you see a 'Connection was not upgraded'"
  echo "      error below, please run these tests on a normal Linux/macOS/Windows"
  echo "      host with a standard Flutter installation."
  echo ""
fi

set +e
"$FLUTTER_BIN" test "$@"
EXIT_CODE=$?
set -e

echo ""
if [ $EXIT_CODE -eq 0 ]; then
  echo "=============================================="
  echo "All tests passed."
  echo "=============================================="
else
  echo "=============================================="
  echo "Tests failed or could not run."
  echo "=============================================="
  echo ""
  echo "If the failure is a WebSocket/501 error, this environment"
  echo "does not support the Flutter tester socket binding."
  echo "Run these tests locally on your development machine:"
  echo "  cd flutter_app && flutter test"
fi

exit $EXIT_CODE
