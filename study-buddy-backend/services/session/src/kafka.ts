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

export async function publishStudySessionCreated(
  correlationId: string,
  sessionId: string,
  creatorId: string,
  participantIds: string[],
  topic: string
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.StudySessionCreated,
    "session-service",
    correlationId,
    { sessionId, creatorId, participantIds, topic }
  );
  await sendEvent(p, Topics.SESSIONS_LIFECYCLE, envelope, sessionId);
}

export async function publishStudySessionJoined(
  correlationId: string,
  sessionId: string,
  userId: string,
  creatorId: string
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.StudySessionJoined,
    "session-service",
    correlationId,
    { sessionId, userId, creatorId }
  );
  await sendEvent(p, Topics.SESSIONS_LIFECYCLE, envelope, sessionId);
}

export async function publishStudySessionUpdated(
  correlationId: string,
  sessionId: string,
  creatorId: string,
  participantIds: string[],
  topic: string
): Promise<void> {
  const p = await getProducer();
  if (!p) return;
  const envelope: EventEnvelope = createEnvelope(
    EventNames.StudySessionUpdated,
    "session-service",
    correlationId,
    { sessionId, creatorId, participantIds, topic }
  );
  await sendEvent(p, Topics.SESSIONS_LIFECYCLE, envelope, sessionId);
}
