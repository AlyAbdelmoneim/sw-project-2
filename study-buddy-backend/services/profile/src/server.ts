import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { verifyToken, authHeaderToken } from "@study-buddy/shared";
import { publishPreferencesUpdated } from "./kafka.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3002;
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
  res.json({ ok: true, service: "profile" });
});

app.get("/profile", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  let profile = await prisma.profile.findUnique({
    where: { userId },
    include: { courses: true, topics: true },
  });
  if (!profile) {
    profile = await prisma.profile.create({
      data: { userId },
      include: { courses: true, topics: true },
    });
  }
  res.json(profile);
});

app.put("/profile", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const {
    studyPace,
    studyMode,
    groupSize,
    studyStyle,
    courses,
    topics,
  }: {
    studyPace?: string | null;
    studyMode?: string | null;
    groupSize?: number | null;
    studyStyle?: string | null;
    courses?: { code: string; name: string }[];
    topics?: { label: string }[];
  } = req.body ?? {};

  let profile = await prisma.profile.findUnique({ where: { userId } });
  if (!profile) {
    profile = await prisma.profile.create({
      data: {
        userId,
        studyPace: studyPace ?? null,
        studyMode: studyMode ?? null,
        groupSize: groupSize ?? null,
        studyStyle: studyStyle ?? null,
        courses: { create: (courses ?? []).map((c) => ({ code: c.code, name: c.name })) },
        topics: { create: (topics ?? []).map((t) => ({ label: t.label })) },
      },
    });
  } else {
    const updatedProfile = await prisma.profile.update({
      where: { userId },
      data: {
        ...(studyPace !== undefined && { studyPace }),
        ...(studyMode !== undefined && { studyMode }),
        ...(groupSize !== undefined && { groupSize }),
        ...(studyStyle !== undefined && { studyStyle }),
      },
    });
    profile = updatedProfile;
    const profileId = updatedProfile.id;
    if (courses) {
      await prisma.course.deleteMany({ where: { profileId } });
      await prisma.course.createMany({
        data: courses.map((c) => ({ profileId, code: c.code, name: c.name })),
      });
    }
    if (topics) {
      await prisma.topic.deleteMany({ where: { profileId } });
      await prisma.topic.createMany({
        data: topics.map((t) => ({ profileId, label: t.label })),
      });
    }
  }

  const full = await prisma.profile.findUnique({
    where: { userId },
    include: { courses: true, topics: true },
  });

  await publishPreferencesUpdated(correlationId(req), {
    userId,
    studyPace: full?.studyPace ?? null,
    studyMode: full?.studyMode ?? null,
    groupSize: full?.groupSize ?? null,
    studyStyle: full?.studyStyle ?? null,
    courses: (full?.courses ?? []).map((c: { code: string; name: string }) => ({
      code: c.code,
      name: c.name,
    })),
    topics: (full?.topics ?? []).map((t: { label: string }) => ({ label: t.label })),
  });
  res.json(full);
});

app.listen(PORT, () => {
  console.log(`profile-service listening on ${PORT}`);
});
