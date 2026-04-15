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

export async function publishMessageSent(
  correlationId: string,
  conversationId: string,
  senderId: string,
  recipientIds: string[],
  preview: string
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.MessageSent,
    "messaging-service",
    correlationId,
    { conversationId, senderId, recipientIds, preview }
  );
  await sendEvent(p, Topics.MATCHING_SIGNALS, envelope, conversationId);
}
