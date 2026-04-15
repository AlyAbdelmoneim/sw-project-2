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

export async function publishAvailabilityUpdated(
  correlationId: string,
  userId: string,
  slots: { dayOfWeek: number; startMinutes: number; endMinutes: number }[]
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.AvailabilityUpdated,
    "availability-service",
    correlationId,
    { userId, slots }
  );
  await sendEvent(p, Topics.USER_AVAILABILITY, envelope, userId);
}
