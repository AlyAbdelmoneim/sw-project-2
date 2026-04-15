FROM node:20-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY . .

RUN npm ci --ignore-scripts

RUN npm run build --workspace @study-buddy/shared

RUN npm run prisma:generate --workspace @study-buddy/service-availability \
  && npm run build --workspace @study-buddy/service-availability \
  && cp -R services/availability/src/generated services/availability/dist/generated

WORKDIR /app/services/availability

EXPOSE 3003

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
