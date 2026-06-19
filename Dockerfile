# ============================================================
# Stage 1: Install dependencies
# ============================================================
FROM node:22-alpine AS deps
WORKDIR /app

RUN npm i -g pnpm@9

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/client/package.json packages/client/
COPY packages/server/package.json packages/server/

RUN pnpm install --frozen-lockfile

# ============================================================
# Stage 2: Build client
# ============================================================
FROM node:22-alpine AS builder
WORKDIR /app

COPY --from=deps /app /app
COPY . .

RUN pnpm --filter @toon-tone/client build

# ============================================================
# Stage 3: Production runtime
# ============================================================
FROM node:22-alpine AS runner
WORKDIR /app

RUN npm i -g pnpm@9

COPY --from=builder /app/packages/client/build ./client
COPY --from=builder /app/packages/server ./server
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/server/node_modules ./server/node_modules
COPY assets ./assets
COPY packages/client/package.json ./client/
COPY packages/server/package.json ./server/

EXPOSE 3000 3001

ENV SERVER_PORT=3001
ENV CLIENT_ORIGIN=http://localhost:3000

COPY scripts/docker-entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
