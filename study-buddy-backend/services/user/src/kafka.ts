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
    const kafka = createKafkaClient(brokers);
    producer = await connectProducer(kafka);
  }
  return producer;
}

export async function publishUserRegistered(
  correlationId: string,
  userId: string,
  email: string
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.UserRegistered,
    "user-service",
    correlationId,
    { userId, email }
  );
  await sendEvent(p, Topics.USER_LIFECYCLE, envelope, userId);
}
