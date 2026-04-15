#!/usr/bin/env bash
# Run all microservices + GraphQL gateway. Requires: cd to study-buddy-backend first, or:
#   ./scripts/run-backend.sh
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
exec npm run dev:all
