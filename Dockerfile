FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY server ./server
COPY web/src/services/money.ts web/src/services/wage-period.ts web/src/services/workspace-metrics.ts ./web/src/services/
COPY infra/firebase-admin.ts infra/voice-config.ts ./infra/
COPY supabase/migrations ./supabase/migrations
COPY tests/docker ./tests/docker
RUN mkdir -p /app/artifacts/private-audio && chown -R node:node /app/artifacts
USER node
EXPOSE 3131
CMD ["/bin/sh", "/app/tests/docker/start-app.sh"]
