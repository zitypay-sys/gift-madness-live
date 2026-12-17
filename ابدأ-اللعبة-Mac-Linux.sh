#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install it from https://nodejs.org then run this again."
  exit 1
fi
[ -d node_modules ] || npm install --omit=dev
echo "Admin: http://localhost:8080/admin"
echo "OBS source: http://localhost:8080/live?obs=1"
npm start
