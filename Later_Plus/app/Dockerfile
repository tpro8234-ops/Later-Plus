# Later — отложенные сообщения (TanStack Start + Nitro + Better Auth + PGLite)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV VITE_AUTH_STANDALONE=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    # Standalone auth: trust the request host (no Grok broker, no fixed URL).
    LATER_STANDALONE=1 \
    # Persist the embedded Postgres on disk; mount a volume at /data to keep it.
    PGLITE_DATA_DIR=/data/pglite \
    # Fixed session-signing secret so sessions survive container restarts.
    # Override with your own long random value in production.
    BETTER_AUTH_SECRET=later-dev-secret-change-me-0123456789abcdef
COPY --from=build /app/.output ./.output
RUN mkdir -p /data/pglite
EXPOSE 8080
CMD ["node", ".output/server/index.mjs"]
