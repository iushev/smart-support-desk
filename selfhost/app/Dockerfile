# syntax=docker/dockerfile:1
# Smart Support Desk – self-hosted Next.js app (standalone output, non-root).

ARG NODE_IMAGE=node:24.22.3-alpine

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

FROM ${NODE_IMAGE} AS scripts-deps
WORKDIR /scripts
COPY scripts/package.json scripts/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholder only so Better Auth does not warn during `next build`; the real secret comes from
# the runtime environment (.env on the server) and is never baked into the image.
RUN BETTER_AUTH_SECRET=build-time-placeholder-not-used-at-runtime-000000 npm run build

FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=scripts-deps --chown=nextjs:nodejs /scripts/node_modules ./scripts/node_modules
COPY --chown=nextjs:nodejs scripts/create-staff.mjs scripts/package.json ./scripts/
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
