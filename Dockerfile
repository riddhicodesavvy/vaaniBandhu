FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server ./server
COPY web/src/services/money.ts web/src/services/wage-period.ts web/src/services/workspace-metrics.ts ./web/src/services/
COPY infra/firebase-admin.ts infra/voice-config.ts ./infra/
COPY supabase/migrations ./supabase/migrations
COPY tests/docker ./tests/docker
RUN mkdir -p /app/artifacts/private-audio && chown -R node:node /app/artifacts
USER node
EXPOSE 3131
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD node -e "fetch('http://127.0.0.1:3131/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["/bin/sh", "/app/tests/docker/start-app.sh"]
