#!/usr/bin/env bash

set -euo pipefail

PORT="${PORT:-8091}"
BASE_URL="${BASE_URL:-http://127.0.0.1:$PORT}"

health_url="$BASE_URL/health"
items_url="$BASE_URL/v1/items"
summary_url="$BASE_URL/v1/savings/summary"

echo "[1/3] health: $health_url"
curl --noproxy '*' -s "$health_url"
echo
echo

echo "[2/3] items: $items_url"
curl --noproxy '*' -s "$items_url"
echo
echo

echo "[3/3] summary: $summary_url"
curl --noproxy '*' -s "$summary_url"
echo
