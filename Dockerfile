ARG API_INTERNAL_URL=http://api:4000
FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package*.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

FROM dependencies AS api-build
COPY apps/api apps/api
RUN npm run db:generate && npm run build -w @supportdesk/api

FROM api-build AS api
ENV NODE_ENV=production
USER node
EXPOSE 4000
CMD ["sh", "-c", "npm run db:migrate && exec node apps/api/dist/main.js"]

FROM dependencies AS web-build
COPY apps/web apps/web
ARG API_INTERNAL_URL
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN npm run build -w @supportdesk/web

FROM base AS web
ARG API_INTERNAL_URL
ENV API_INTERNAL_URL=$API_INTERNAL_URL
ENV NODE_ENV=production
COPY --chown=node:node --from=web-build /app/node_modules ./node_modules
COPY --chown=node:node --from=web-build /app/apps/web ./apps/web
COPY --from=web-build /app/package.json ./package.json
WORKDIR /app/apps/web
USER node
EXPOSE 3000
CMD ["node", "../../node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]
