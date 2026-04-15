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

export async function publishMatchIdentified(
  correlationId: string,
  userId: string,
  matchedUserId: string,
  score: number,
  explanations: string[]
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.MatchIdentified,
    "matching-service",
    correlationId,
    { userId, matchedUserId, score, explanations }
  );
  await sendEvent(p, Topics.MATCHING_SIGNALS, envelope, `${userId}:${matchedUserId}`);
}

export async function publishBuddyRequestCreated(
  correlationId: string,
  requestId: string,
  fromUserId: string,
  toUserId: string
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.BuddyRequestCreated,
    "matching-service",
    correlationId,
    { requestId, fromUserId, toUserId }
  );
  await sendEvent(p, Topics.MATCHING_SIGNALS, envelope, requestId);
}
