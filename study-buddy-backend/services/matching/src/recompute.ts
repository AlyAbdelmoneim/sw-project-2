import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { compatibilityScore, type UserFacets, type Slot, type Course, type Topic } from "./scoring.js";
import { publishMatchIdentified } from "./kafka.js";

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function upsertPreferenceSnapshot(data: {
  userId: string;
  studyPace?: string | null;
  studyMode?: string | null;
  groupSize?: number | null;
  studyStyle?: string | null;
  courses?: Course[];
  topics?: Topic[];
}): Promise<void> {
  await prisma.preferenceSnapshot.upsert({
    where: { userId: data.userId },
    create: {
      userId: data.userId,
      studyPace: data.studyPace ?? null,
      studyMode: data.studyMode ?? null,
      groupSize: data.groupSize ?? null,
      studyStyle: data.studyStyle ?? null,
      coursesJson: JSON.stringify(data.courses ?? []),
      topicsJson: JSON.stringify(data.topics ?? []),
    },
    update: {
      studyPace: data.studyPace ?? null,
      studyMode: data.studyMode ?? null,
      groupSize: data.groupSize ?? null,
      studyStyle: data.studyStyle ?? null,
      coursesJson: JSON.stringify(data.courses ?? []),
      topicsJson: JSON.stringify(data.topics ?? []),
    },
  });
}

export async function upsertAvailabilitySnapshot(
  userId: string,
  slots: Slot[]
): Promise<void> {
  await prisma.availabilitySnapshot.upsert({
    where: { userId },
    create: { userId, slotsJson: JSON.stringify(slots) },
    update: { slotsJson: JSON.stringify(slots) },
  });
}

export async function ensureUserSnapshots(userId: string): Promise<void> {
  await prisma.preferenceSnapshot.upsert({
    where: { userId },
    create: {
      userId,
      coursesJson: "[]",
      topicsJson: "[]",
    },
    update: {},
  });
  await prisma.availabilitySnapshot.upsert({
    where: { userId },
    create: { userId, slotsJson: "[]" },
    update: {},
  });
}

async function buildFacets(userId: string, cache: {
  prefs: Awaited<ReturnType<typeof prisma.preferenceSnapshot.findMany>>;
  avails: Awaited<ReturnType<typeof prisma.availabilitySnapshot.findMany>>;
}): Promise<UserFacets> {
  const p = cache.prefs.find((x) => x.userId === userId);
  const a = cache.avails.find((x) => x.userId === userId);
  return {
    userId,
    studyPace: p?.studyPace ?? null,
    studyMode: p?.studyMode ?? null,
    groupSize: p?.groupSize ?? null,
    studyStyle: p?.studyStyle ?? null,
    courses: p ? parseJson<Course[]>(p.coursesJson, []) : [],
    topics: p ? parseJson<Topic[]>(p.topicsJson, []) : [],
    slots: a ? parseJson<Slot[]>(a.slotsJson, []) : [],
  };
}

/** Recomputes ranked matches for one user and optionally publishes MatchIdentified for top matches above threshold. */
export async function recomputeMatchesForUser(
  changedUserId: string,
  opts?: { notify?: boolean }
): Promise<void> {
  const notify = opts?.notify !== false;
  const prefs = await prisma.preferenceSnapshot.findMany();
  const avails = await prisma.availabilitySnapshot.findMany();
  const cache = { prefs, avails };
  if (prefs.length < 1) return;

  const self = await buildFacets(changedUserId, cache);
  const results: { matchedUserId: string; score: number; explanations: string[] }[] = [];

  for (const p of prefs) {
    if (p.userId === changedUserId) continue;
    const other = await buildFacets(p.userId, cache);
    const { score, explanations } = compatibilityScore(self, other);
    if (score <= 0) continue;
    results.push({ matchedUserId: other.userId, score, explanations });
  }

  results.sort((a, b) => b.score - a.score);
  const top = results.slice(0, 30);

  await prisma.matchCandidate.deleteMany({ where: { userId: changedUserId } });
  for (const r of top) {
    await prisma.matchCandidate.create({
      data: {
        userId: changedUserId,
        matchedUserId: r.matchedUserId,
        score: r.score,
        explanationsJson: JSON.stringify(r.explanations),
      },
    });
  }

  if (notify) {
    const correlationId = randomUUID();
    const minScore = Number(process.env.MATCH_NOTIFY_MIN_SCORE ?? "15");
    const threshold = Number.isFinite(minScore) ? minScore : 15;
    const toNotify = top.filter((t) => t.score >= threshold).slice(0, 5);
    for (const n of toNotify) {
      await publishMatchIdentified(
        correlationId,
        changedUserId,
        n.matchedUserId,
        n.score,
        n.explanations
      );
    }
  }
}

/** Recompute match lists for every user; only `notifyUserId` triggers MatchIdentified events. */
export async function recomputeAllUsers(notifyUserId?: string): Promise<void> {
  const prefs = await prisma.preferenceSnapshot.findMany();
  for (const p of prefs) {
    await recomputeMatchesForUser(p.userId, { notify: p.userId === notifyUserId });
  }
}
