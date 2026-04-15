import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { verifyToken, authHeaderToken } from "@study-buddy/shared";
import { publishMessageSent } from "./kafka.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3007;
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

function correlationId(req: express.Request): string {
  return (req.headers["x-correlation-id"] as string) || randomUUID();
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "messaging" });
});

/** Find or create a two-user conversation */
app.post("/conversations", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { otherUserId } = req.body ?? {};
  if (!otherUserId || typeof otherUserId !== "string") {
    res.status(400).json({ error: "otherUserId required" });
    return;
  }
  if (otherUserId === userId) {
    res.status(400).json({ error: "Invalid peer" });
    return;
  }

  const existing = await prisma.conversation.findMany({
    where: {
      AND: [
        { members: { some: { userId } } },
        { members: { some: { userId: otherUserId } } },
      ],
    },
    include: { members: true },
  });
  const pair = existing.find((c) => c.members.length === 2);
  if (pair) {
    res.json(pair);
    return;
  }

  const conv = await prisma.conversation.create({
    data: {
      members: {
        create: [{ userId }, { userId: otherUserId }],
      },
    },
    include: { members: true },
  });
  res.status(201).json(conv);
});

app.get("/conversations", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    include: {
      conversation: {
        include: { members: true, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
      },
    },
  });
  res.json(memberships.map((m) => m.conversation));
});

app.get("/conversations/:id/messages", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const member = await prisma.conversationMember.findFirst({
    where: { conversationId: id, userId },
  });
  if (!member) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const messages = await prisma.message.findMany({
    where: { conversationId: id },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  res.json(messages);
});

app.post("/conversations/:id/messages", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const { body } = req.body ?? {};
  if (!body || typeof body !== "string") {
    res.status(400).json({ error: "body required" });
    return;
  }
  const member = await prisma.conversationMember.findFirst({
    where: { conversationId: id, userId },
    include: { conversation: { include: { members: true } } },
  });
  if (!member) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const msg = await prisma.message.create({
    data: {
      conversationId: id,
      senderId: userId,
      body,
    },
  });
  const recipients = member.conversation.members
    .map((m) => m.userId)
    .filter((uid) => uid !== userId);
  await publishMessageSent(correlationId(req), id, userId, recipients, body.slice(0, 120));
  res.status(201).json(msg);
});

app.listen(PORT, () => {
  console.log(`messaging-service listening on ${PORT}`);
});
