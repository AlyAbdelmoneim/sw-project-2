export type Course = { code: string; name: string };
export type Topic = { label: string };
export type Slot = { dayOfWeek: number; startMinutes: number; endMinutes: number };

export type UserFacets = {
  userId: string;
  studyPace: string | null;
  studyMode: string | null;
  groupSize: number | null;
  studyStyle: string | null;
  courses: Course[];
  topics: Topic[];
  slots: Slot[];
};

function overlapMinutes(a: Slot, b: Slot): number {
  if (a.dayOfWeek !== b.dayOfWeek) return 0;
  const start = Math.max(a.startMinutes, b.startMinutes);
  const end = Math.min(a.endMinutes, b.endMinutes);
  return Math.max(0, end - start);
}

function totalOverlap(slotsA: Slot[], slotsB: Slot[]): number {
  let t = 0;
  for (const a of slotsA) {
    for (const b of slotsB) {
      t += overlapMinutes(a, b);
    }
  }
  return t;
}

function sharedCourses(a: Course[], b: Course[]): string[] {
  const codes = new Set(a.map((c) => c.code.toLowerCase()));
  return b.filter((c) => codes.has(c.code.toLowerCase())).map((c) => c.code);
}

function sharedTopics(a: Topic[], b: Topic[]): string[] {
  const labels = new Set(a.map((x) => x.label.toLowerCase()));
  return b.filter((x) => labels.has(x.label.toLowerCase())).map((x) => x.label);
}

/** Returns score 0-100 and human-readable explanations */
export function compatibilityScore(u: UserFacets, v: UserFacets): { score: number; explanations: string[] } {
  const explanations: string[] = [];
  let raw = 0;

  const courses = sharedCourses(u.courses, v.courses);
  raw += Math.min(35, courses.length * 12);
  if (courses.length) {
    explanations.push(`Shared course(s): ${courses.slice(0, 5).join(", ")}${courses.length > 5 ? "…" : ""}`);
  }

  const topics = sharedTopics(u.topics, v.topics);
  raw += Math.min(25, topics.length * 10);
  if (topics.length) {
    explanations.push(`Shared topic(s): ${topics.slice(0, 5).join(", ")}${topics.length > 5 ? "…" : ""}`);
  }

  const overlap = totalOverlap(u.slots, v.slots);
  raw += Math.min(25, overlap / 60);
  if (overlap > 0) {
    explanations.push(`Overlapping availability (~${Math.round(overlap)} min)`);
  }

  if (u.studyMode && v.studyMode && u.studyMode === v.studyMode) {
    raw += 5;
    explanations.push(`Same study mode (${u.studyMode})`);
  }
  if (u.studyPace && v.studyPace && u.studyPace === v.studyPace) {
    raw += 5;
    explanations.push(`Same study pace (${u.studyPace})`);
  }
  if (u.groupSize && v.groupSize && u.groupSize === v.groupSize) {
    raw += 3;
    explanations.push(`Same preferred group size (${u.groupSize})`);
  }
  if (u.studyStyle && v.studyStyle && u.studyStyle === v.studyStyle) {
    raw += 2;
    explanations.push(`Similar study style (${u.studyStyle})`);
  }

  const score = Math.min(100, Math.round(raw));
  if (explanations.length === 0) {
    explanations.push("Potential match — add courses, topics, or availability to improve ranking");
  }
  return { score, explanations };
}
