import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { verifyToken, authHeaderToken } from "@study-buddy/shared";
import { hasOverlapWithAny } from "./overlap.js";
import { publishAvailabilityUpdated } from "./kafka.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3003;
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
  res.json({ ok: true, service: "availability" });
});

app.get("/availability", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const slots = await prisma.availabilitySlot.findMany({
    where: { userId },
    orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }],
  });
  res.json(slots);
});

app.post("/availability", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { dayOfWeek, startMinutes, endMinutes } = req.body ?? {};
  if (
    typeof dayOfWeek !== "number" ||
    typeof startMinutes !== "number" ||
    typeof endMinutes !== "number"
  ) {
    res.status(400).json({ error: "dayOfWeek, startMinutes, endMinutes required" });
    return;
  }
  if (dayOfWeek < 0 || dayOfWeek > 6 || startMinutes < 0 || endMinutes > 1440 || startMinutes >= endMinutes) {
    res.status(400).json({ error: "Invalid slot range" });
    return;
  }
  const existing = await prisma.availabilitySlot.findMany({ where: { userId } });
  const candidate = { dayOfWeek, startMinutes, endMinutes };
  if (hasOverlapWithAny(candidate, existing)) {
    res.status(409).json({ error: "Slot overlaps an existing entry" });
    return;
  }
  const slot = await prisma.availabilitySlot.create({
    data: { userId, dayOfWeek, startMinutes, endMinutes },
  });
  const all = await prisma.availabilitySlot.findMany({ where: { userId } });
  await publishAvailabilityUpdated(
    correlationId(req),
    userId,
    all.map((s: { dayOfWeek: number; startMinutes: number; endMinutes: number }) => ({
      dayOfWeek: s.dayOfWeek,
      startMinutes: s.startMinutes,
      endMinutes: s.endMinutes,
    }))
  );
  res.status(201).json(slot);
});

app.patch("/availability/:id", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const { dayOfWeek, startMinutes, endMinutes } = req.body ?? {};
  const current = await prisma.availabilitySlot.findFirst({ where: { id, userId } });
  if (!current) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const next = {
    dayOfWeek: typeof dayOfWeek === "number" ? dayOfWeek : current.dayOfWeek,
    startMinutes: typeof startMinutes === "number" ? startMinutes : current.startMinutes,
    endMinutes: typeof endMinutes === "number" ? endMinutes : current.endMinutes,
  };
  if (next.dayOfWeek < 0 || next.dayOfWeek > 6 || next.startMinutes >= next.endMinutes) {
    res.status(400).json({ error: "Invalid slot range" });
    return;
  }
  const existing = await prisma.availabilitySlot.findMany({ where: { userId } });
  if (hasOverlapWithAny(next, existing, id)) {
    res.status(409).json({ error: "Slot overlaps an existing entry" });
    return;
  }
  const slot = await prisma.availabilitySlot.update({
    where: { id },
    data: { dayOfWeek: next.dayOfWeek, startMinutes: next.startMinutes, endMinutes: next.endMinutes },
  });
  const all = await prisma.availabilitySlot.findMany({ where: { userId } });
  await publishAvailabilityUpdated(
    correlationId(req),
    userId,
    all.map((s: { dayOfWeek: number; startMinutes: number; endMinutes: number }) => ({
      dayOfWeek: s.dayOfWeek,
      startMinutes: s.startMinutes,
      endMinutes: s.endMinutes,
    }))
  );
  res.json(slot);
});

app.delete("/availability/:id", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { id } = req.params;
  const current = await prisma.availabilitySlot.findFirst({ where: { id, userId } });
  if (!current) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  await prisma.availabilitySlot.delete({ where: { id } });
  const all = await prisma.availabilitySlot.findMany({ where: { userId } });
  await publishAvailabilityUpdated(
    correlationId(req),
    userId,
    all.map((s: { dayOfWeek: number; startMinutes: number; endMinutes: number }) => ({
      dayOfWeek: s.dayOfWeek,
      startMinutes: s.startMinutes,
      endMinutes: s.endMinutes,
    }))
  );
  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`availability-service listening on ${PORT}`);
});
