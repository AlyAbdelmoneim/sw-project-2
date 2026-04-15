import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { verifyToken, authHeaderToken } from "@study-buddy/shared";
import { publishBuddyRequestCreated } from "./kafka.js";
import { recomputeMatchesForUser } from "./recompute.js";
import { startMatchingConsumers } from "./consumer.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3004;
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
  res.json({ ok: true, service: "matching" });
});

app.get("/recommendations", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const rows = await prisma.matchCandidate.findMany({
    where: { userId },
    orderBy: { score: "desc" },
    take: 50,
  });
  res.json(
    rows.map((r) => ({
      matchedUserId: r.matchedUserId,
      score: r.score,
      explanations: JSON.parse(r.explanationsJson || "[]") as string[],
    }))
  );
});

app.get("/recommendations/:matchedUserId", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { matchedUserId } = req.params;
  const row = await prisma.matchCandidate.findFirst({
    where: { userId, matchedUserId },
  });
  if (!row) {
    res.status(404).json({ error: "Match not found" });
    return;
  }
  res.json({
    matchedUserId: row.matchedUserId,
    score: row.score,
    explanations: JSON.parse(row.explanationsJson || "[]") as string[],
  });
});

app.post("/buddy-requests", requireAuth, async (req, res) => {
  const fromUserId = (req as express.Request & { userId: string }).userId;
  const { toUserId } = req.body ?? {};
  if (!toUserId || typeof toUserId !== "string") {
    res.status(400).json({ error: "toUserId required" });
    return;
  }
  if (fromUserId === toUserId) {
    res.status(400).json({ error: "Cannot request yourself" });
    return;
  }
  const existing = await prisma.buddyRequest.findFirst({
    where: {
      fromUserId,
      toUserId,
      status: "pending",
    },
  });
  if (existing) {
    res.status(409).json({ error: "Request already pending" });
    return;
  }
  const correlationId = (req.headers["x-correlation-id"] as string) || randomUUID();
  const br = await prisma.buddyRequest.create({
    data: { fromUserId, toUserId, status: "pending" },
  });
  await publishBuddyRequestCreated(correlationId, br.id, fromUserId, toUserId);
  res.status(201).json(br);
});

app.get("/buddy-requests/incoming", requireAuth, async (req, res) => {
  const toUserId = (req as express.Request & { userId: string }).userId;
  const rows = await prisma.buddyRequest.findMany({
    where: { toUserId, status: "pending" },
    orderBy: { createdAt: "desc" },
  });
  res.json(rows);
});

app.get("/buddy-requests/outgoing", requireAuth, async (req, res) => {
  const fromUserId = (req as express.Request & { userId: string }).userId;
  const rows = await prisma.buddyRequest.findMany({
    where: { fromUserId },
    orderBy: { createdAt: "desc" },
  });
  res.json(rows);
});

app.patch("/buddy-requests/:id/accept", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const br = await prisma.buddyRequest.findFirst({
    where: { id, toUserId: userId, status: "pending" },
  });
  if (!br) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const updated = await prisma.buddyRequest.update({
    where: { id },
    data: { status: "accepted" },
  });
  res.json(updated);
});

app.patch("/buddy-requests/:id/reject", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const br = await prisma.buddyRequest.findFirst({
    where: { id, toUserId: userId, status: "pending" },
  });
  if (!br) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const updated = await prisma.buddyRequest.update({
    where: { id },
    data: { status: "rejected" },
  });
  res.json(updated);
});

app.post("/internal/recompute", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  await recomputeMatchesForUser(userId);
  res.json({ ok: true });
});

app.listen(PORT, async () => {
  console.log(`matching-service listening on ${PORT}`);
  await startMatchingConsumers().catch((e) => console.error("Kafka consumer failed", e));
});
