import {
  createKafkaClient,
  connectProducer,
  sendEvent,
  Topics,
  EventNames,
  createEnvelope,
  type EventEnvelope,
} from "@study-buddy/shared";
import type { Producer } from "kafkajs";

let producer: Producer | null = null;

export async function getProducer(): Promise<Producer | null> {
  const brokers = process.env.KAFKA_BROKERS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!brokers?.length) return null;
  if (!producer) {
    producer = await connectProducer(createKafkaClient(brokers));
  }
  return producer;
}

export async function publishPreferencesUpdated(
  correlationId: string,
  snapshot: {
    userId: string;
    studyPace: string | null;
    studyMode: string | null;
    groupSize: number | null;
    studyStyle: string | null;
    courses: { code: string; name: string }[];
    topics: { label: string }[];
  }
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.UserPreferencesUpdated,
    "profile-service",
    correlationId,
    snapshot
  );
  await sendEvent(p, Topics.USER_PREFERENCES, envelope, snapshot.userId);
}
