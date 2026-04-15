import {
  Topics,
  EventNames,
  UserRegisteredPayload,
  UserPreferencesUpdatedPayload,
  AvailabilityUpdatedPayload,
  createKafkaClient,
  runConsumer,
  type EventEnvelope,
} from "@study-buddy/shared";
import {
  ensureUserSnapshots,
  upsertPreferenceSnapshot,
  upsertAvailabilitySnapshot,
  recomputeAllUsers,
} from "./recompute.js";

export async function startMatchingConsumers(): Promise<void> {
  const brokers = process.env.KAFKA_BROKERS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!brokers?.length) {
    console.warn("matching-service: KAFKA_BROKERS not set, skipping Kafka consumer");
    return;
  }
  const kafka = createKafkaClient(brokers);
  await runConsumer(
    kafka,
    "matching-service",
    [Topics.USER_LIFECYCLE, Topics.USER_PREFERENCES, Topics.USER_AVAILABILITY],
    async (envelope: EventEnvelope) => {
      const triggerUserId = await handleEnvelope(envelope);
      if (triggerUserId) {
        await recomputeAllUsers(triggerUserId);
      }
    }
  );
  console.log("matching-service: Kafka consumer running");
}

async function handleEnvelope(envelope: EventEnvelope): Promise<string | null> {
  switch (envelope.eventName) {
    case EventNames.UserRegistered: {
      const p = UserRegisteredPayload.safeParse(envelope.payload);
      if (!p.success) return null;
      await ensureUserSnapshots(p.data.userId);
      return p.data.userId;
    }
    case EventNames.UserPreferencesUpdated: {
      const p = UserPreferencesUpdatedPayload.safeParse(envelope.payload);
      if (!p.success) return null;
      const d = p.data;
      await upsertPreferenceSnapshot({
        userId: d.userId,
        studyPace: d.studyPace ?? null,
        studyMode: d.studyMode ?? null,
        groupSize: d.groupSize ?? null,
        studyStyle: d.studyStyle ?? null,
        courses: d.courses ?? [],
        topics: d.topics ?? [],
      });
      return d.userId;
    }
    case EventNames.AvailabilityUpdated: {
      const p = AvailabilityUpdatedPayload.safeParse(envelope.payload);
      if (!p.success) return null;
      await upsertAvailabilitySnapshot(p.data.userId, p.data.slots ?? []);
      return p.data.userId;
    }
    default:
      return null;
  }
}
