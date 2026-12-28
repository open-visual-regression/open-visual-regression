# syntax=docker/dockerfile:1
#
# Build from the repository root:
#   docker build -f apps/web/Dockerfile -t open-visual-regression/web .

ARG NODE_VERSION=26.15.1
# Keep in sync with the "turbo" devDependency in the root package.json.
# renovate: datasource=npm depName=turbo
ARG TURBO_VERSION=2.11.17
# renovate: datasource=npm depName=pnpm
ARG PNPM_VERSION=12.30.1

FROM node:${NODE_VERSION}-slim AS pruner
ARG TURBO_VERSION
WORKDIR /app
RUN npm install -g turbo@${TURBO_VERSION}
COPY . .
RUN turbo prune @ovr/web --docker

FROM node:${NODE_VERSION}-slim AS builder
ARG PNPM_VERSION
ENV HUSKY=0 \
    CI=1 \
    NEXT_TELEMETRY_DISABLED=1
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
# Throwaway secret so Better Auth's prod init does not throw; not baked in, real one is set at runtime.
RUN BETTER_AUTH_SECRET="$(node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("base64url"))')" \
    pnpm exec turbo run build --filter=@ovr/web

FROM node:${NODE_VERSION}-slim AS runner
ARG UID=1001
ARG GID=1001
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
WORKDIR /app
RUN groupadd --system --gid ${GID} nodejs && \
    useradd --system --uid ${UID} --gid ${GID} nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
