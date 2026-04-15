import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma } from "./prisma.js";
import { verifyToken, authHeaderToken } from "@study-buddy/shared";
import { startNotificationConsumers } from "./consumer.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3006;
const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = authHeaderToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const payload = verifyToken(JWT_SECRET, token);
    (req as express.Request & { userId: string }).userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "notification" });
});

app.get("/notifications", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const rows = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json(rows);
});

app.patch("/notifications/:id/read", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const n = await prisma.notification.findFirst({ where: { id, userId } });
  if (!n) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const updated = await prisma.notification.update({
    where: { id },
    data: { read: true },
  });
  res.json(updated);
});

app.post("/notifications/read-all", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
  res.json({ ok: true });
});

app.listen(PORT, async () => {
  console.log(`notification-service listening on ${PORT}`);
  await startNotificationConsumers().catch((e) => console.error("Kafka consumer failed", e));
});
