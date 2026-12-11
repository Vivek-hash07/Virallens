#!/bin/sh
# Container entrypoint. Starts as root only to make the data volume writable
# (a freshly mounted volume, e.g. on Railway, is owned by root), then drops to
# the unprivileged `node` user for everything else.
set -e

mkdir -p /app/data/uploads /app/data/chroma
# Only the top-level folders: files created later already belong to `node`.
chown node:node /app/data /app/data/uploads /app/data/chroma

# concurrently -k: if Chroma or the app exits, both stop and the platform
# restarts the container in a clean state. Chroma binds to 127.0.0.1 because
# it otherwise listens only on IPv6 ::1, which the app doesn't connect to.
exec setpriv --reuid=node --regid=node --init-groups \
  concurrently -k -n chroma,app \
  "chroma run --path /app/data/chroma --host 127.0.0.1 --port 8000" \
  "tsx server/index.ts"
