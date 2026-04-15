FROM node:20-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY . .

RUN npm ci --ignore-scripts

RUN npm run build --workspace @study-buddy/shared

RUN npm run prisma:generate --workspace @study-buddy/service-notification \
  && npm run build --workspace @study-buddy/service-notification \
  && cp -R services/notification/src/generated services/notification/dist/generated

WORKDIR /app/services/notification

EXPOSE 3006

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
