import "dotenv/config";
import http from "http";
import express from "express";
import cors from "cors";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { GraphQLError } from "graphql";
import { authHeaderToken } from "@study-buddy/shared";
import { newCorrelationId, type GatewayContext } from "./http.js";
import { typeDefs } from "./schema.js";
import { resolvers } from "./resolvers.js";

const PORT = Number(process.env.PORT) || 4000;

const app = express();
const httpServer = http.createServer(app);

const server = new ApolloServer<GatewayContext>({
  typeDefs,
  resolvers,
  formatError: (err) => {
    const ext = err.extensions as { status?: number; body?: unknown } | undefined;
    if (ext?.status && ext.status >= 400 && ext.status < 500) {
      return new GraphQLError(err.message, {
        extensions: { code: "BAD_REQUEST", status: ext.status, body: ext.body },
      });
    }
    return err;
  },
});

function buildContext(req: express.Request): GatewayContext {
  const token = authHeaderToken(req.headers.authorization);
  const cid = (req.headers["x-correlation-id"] as string) || newCorrelationId();
  return { token, correlationId: cid };
}

async function main() {
  await server.start();
  app.use(
    "/graphql",
    cors<cors.CorsRequest>(),
    express.json(),
    expressMiddleware(server, {
      context: async ({ req }) => buildContext(req),
    })
  );

  app.get("/health", (_req, res) => {
    res.json({ ok: true, gateway: true });
  });

  httpServer.listen(PORT, () => {
    console.log(`GraphQL gateway http://127.0.0.1:${PORT}/graphql`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
