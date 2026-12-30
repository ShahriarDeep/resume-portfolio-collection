FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates && npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN CONTAINER_BUILD=1 npm run build
FROM node:22-bookworm-slim
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder /app/migrations ./migrations
RUN mkdir -p data/uploads && chown -R node:node data
USER node
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["node","server.js"]