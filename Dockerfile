# Production image: the app (Express + Next.js) and Chroma in one container.
# Persistent data (uploaded originals and the Chroma index) lives in /app/data:
# mount a volume there. Postgres and Redis are external (DATABASE_URL, REDIS_URL).
#
#   docker build -t virallens .
#   docker run -p 3000:3000 --env-file .env -v virallens-data:/app/data virallens

# Debian trixie, not Alpine or bookworm: Chroma's native bindings need
# glibc 2.39 or newer.
FROM node:22-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-trixie-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    UPLOAD_DIR=/app/data/uploads \
    CHROMA_URL=http://127.0.0.1:8000 \
    PATH=/app/node_modules/.bin:$PATH
# procps: concurrently needs `ps` to stop the other process on exit.
RUN apt-get update && apt-get install -y --no-install-recommends procps \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app /app
# The app runs as `node` and Next.js writes its page cache under .next.
RUN chown -R node:node /app/.next
EXPOSE 3000
# Runs as root just long enough to make /app/data writable, then switches to
# the `node` user and starts Chroma and the app (see docker/entrypoint.sh).
ENTRYPOINT ["/app/docker/entrypoint.sh"]
