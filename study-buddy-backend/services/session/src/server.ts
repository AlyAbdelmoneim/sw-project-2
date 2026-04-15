import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { verifyToken, authHeaderToken } from "@study-buddy/shared";
import {
  publishStudySessionCreated,
  publishStudySessionJoined,
  publishStudySessionUpdated,
} from "./kafka.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3005;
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
  res.json({ ok: true, service: "session" });
});

app.get("/sessions", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const parts = await prisma.sessionParticipant.findMany({
    where: { userId },
    include: { session: true },
  });
  res.json(parts.map((p) => p.session));
});

app.post("/sessions", requireAuth, async (req, res) => {
  const creatorId = (req as express.Request & { userId: string }).userId;
  const {
    topic,
    startsAt,
    durationMinutes,
    sessionType,
    roomOrLink,
    creatorContact,
    participantUserIds,
  }: {
    topic?: string;
    startsAt?: string;
    durationMinutes?: number;
    sessionType?: string;
    roomOrLink?: string;
    creatorContact?: string;
    participantUserIds?: string[];
  } = req.body ?? {};

  if (!topic || !startsAt || !durationMinutes || !sessionType) {
    res.status(400).json({ error: "topic, startsAt, durationMinutes, sessionType required" });
    return;
  }

  const session = await prisma.studySession.create({
    data: {
      creatorId,
      topic,
      startsAt: new Date(startsAt),
      durationMinutes,
      sessionType,
      roomOrLink: roomOrLink ?? null,
      creatorContact: creatorContact ?? null,
      participants: {
        create: [{ userId: creatorId, contactSnapshot: creatorContact ?? null }],
      },
    },
    include: { participants: true },
  });

  const extraIds = (participantUserIds ?? []).filter((id) => id !== creatorId);
  for (const uid of extraIds) {
    await prisma.sessionParticipant.create({
      data: {
        sessionId: session.id,
        userId: uid,
        contactSnapshot: null,
      },
    });
  }

  const full = await prisma.studySession.findUnique({
    where: { id: session.id },
    include: { participants: true },
  });

  const allParticipantIds = full?.participants.map((p) => p.userId) ?? [creatorId];
  await publishStudySessionCreated(
    correlationId(req),
    session.id,
    creatorId,
    allParticipantIds,
    topic
  );

  res.status(201).json(full);
});

app.post("/sessions/:id/join", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const { contactSnapshot } = req.body ?? {};
  const session = await prisma.studySession.findFirst({
    where: { id, cancelled: false },
    include: { participants: true },
  });
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const exists = session.participants.some((p) => p.userId === userId);
  if (exists) {
    res.status(409).json({ error: "Already joined" });
    return;
  }
  await prisma.sessionParticipant.create({
    data: {
      sessionId: id,
      userId,
      contactSnapshot: typeof contactSnapshot === "string" ? contactSnapshot : null,
    },
  });
  const participants = await prisma.sessionParticipant.findMany({ where: { sessionId: id } });
  await publishStudySessionJoined(correlationId(req), id, userId, session.creatorId);
  await publishStudySessionUpdated(
    correlationId(req),
    id,
    session.creatorId,
    participants.map((p) => p.userId),
    session.topic
  );
  res.status(201).json({ ok: true });
});

app.post("/sessions/:id/leave", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const session = await prisma.studySession.findFirst({ where: { id } });
  if (!session) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (session.creatorId === userId) {
    res.status(400).json({ error: "Creator should cancel session instead" });
    return;
  }
  await prisma.sessionParticipant.deleteMany({ where: { sessionId: id, userId } });
  const participants = await prisma.sessionParticipant.findMany({ where: { sessionId: id } });
  await publishStudySessionUpdated(
    correlationId(req),
    id,
    session.creatorId,
    participants.map((p) => p.userId),
    session.topic
  );
  res.json({ ok: true });
});

app.post("/sessions/:id/cancel", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const session = await prisma.studySession.findFirst({ where: { id, creatorId: userId } });
  if (!session) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const updated = await prisma.studySession.update({
    where: { id },
    data: { cancelled: true },
  });
  const participants = await prisma.sessionParticipant.findMany({ where: { sessionId: id } });
  await publishStudySessionUpdated(
    correlationId(req),
    id,
    userId,
    participants.map((p) => p.userId),
    updated.topic
  );
  res.json(updated);
});

app.listen(PORT, () => {
  console.log(`session-service listening on ${PORT}`);
});
