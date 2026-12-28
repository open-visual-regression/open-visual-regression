# syntax=docker/dockerfile:1
#
# Build from the repository root:
#   docker build -f apps/bull-board/Dockerfile -t open-visual-regression/bull-board .

ARG NODE_VERSION=26.15.1
# Keep in sync with the "turbo" devDependency in the root package.json.
# renovate: datasource=npm depName=turbo
ARG TURBO_VERSION=2.11.17
# renovate: datasource=npm depName=pnpm
ARG PNPM_VERSION=11.29.1

FROM node:${NODE_VERSION}-slim AS pruner
ARG TURBO_VERSION
WORKDIR /app
RUN npm install -g turbo@${TURBO_VERSION}
COPY . .
RUN turbo prune @ovr/bull-board --docker

FROM node:${NODE_VERSION}-slim AS builder
ARG PNPM_VERSION
ENV HUSKY=0 \
    CI=1
WORKDIR /app
RUN npm install -g pnpm@${PNPM_VERSION} && \
    apt-get update && \
    apt-get install -y --no-install-recommends python3 make g++ ca-certificates && \
    rm -rf /var/lib/apt/lists/*

COPY --from=pruner /app/out/json/pnpm-lock.yaml /app/out/json/pnpm-workspace.yaml ./
RUN pnpm fetch

COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/full/ .
RUN pnpm install --frozen-lockfile --offline
RUN pnpm exec turbo run build --filter=@ovr/bull-board
RUN pnpm --filter @ovr/bull-board deploy --prod --legacy /prod

FROM node:${NODE_VERSION}-slim AS runner
ARG UID=1001
ARG GID=1001
ENV NODE_ENV=production \
    BULL_BOARD_PORT=3001
WORKDIR /app
RUN groupadd --system --gid ${GID} nodejs && \
    useradd --system --uid ${UID} --gid ${GID} nodejs

COPY --from=builder --chown=nodejs:nodejs /prod/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/apps/bull-board/dist ./dist

USER nodejs
EXPOSE 3001
CMD ["node", "dist/index.js"]
