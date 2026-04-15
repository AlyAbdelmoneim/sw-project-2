FROM node:20-bookworm-slim
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
COPY . .
RUN npm ci --ignore-scripts
RUN npm run build --workspace @study-buddy/shared
RUN npm run build --workspace @study-buddy/gateway
WORKDIR /app/gateway
EXPOSE 4000
CMD ["node", "dist/server.js"]
