import {
  Topics,
  EventNames,
  MatchIdentifiedPayload,
  BuddyRequestCreatedPayload,
  StudySessionCreatedPayload,
  StudySessionJoinedPayload,
  StudySessionUpdatedPayload,
  MessageSentPayload,
  createKafkaClient,
  runConsumer,
  type EventEnvelope,
} from "@study-buddy/shared";
import { prisma } from "./prisma.js";

export async function startNotificationConsumers(): Promise<void> {
  const brokers = process.env.KAFKA_BROKERS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (!brokers?.length) {
    console.warn("notification-service: KAFKA_BROKERS not set, skipping Kafka consumer");
    return;
  }
  const kafka = createKafkaClient(brokers);
  const fromBeginning = process.env.KAFKA_FROM_BEGINNING === "true";
  await runConsumer(
    kafka,
    "notification-service",
    [Topics.MATCHING_SIGNALS, Topics.SESSIONS_LIFECYCLE],
    async (envelope: EventEnvelope) => {
      try {
        await handleEnvelope(envelope);
      } catch (e) {
        console.error("notification-service: handler error", envelope.eventName, e);
        throw e;
      }
    },
    { fromBeginning }
  );
  console.log(
    `notification-service: Kafka consumer running (fromBeginning=${fromBeginning}, topics=${Topics.MATCHING_SIGNALS}, ${Topics.SESSIONS_LIFECYCLE})`
  );
}

async function handleEnvelope(envelope: EventEnvelope): Promise<void> {
  const corr = envelope.correlationId;
  switch (envelope.eventName) {
    case EventNames.MatchIdentified: {
      const p = MatchIdentifiedPayload.safeParse(envelope.payload);
      if (!p.success) return;
      await prisma.notification.create({
        data: {
          userId: p.data.userId,
          type: "match",
          title: "New study buddy match",
          body: `Compatibility ${Math.round(p.data.score)}% with ${p.data.matchedUserId}`,
          correlationId: corr,
          metadataJson: JSON.stringify({
            matchedUserId: p.data.matchedUserId,
            explanations: p.data.explanations,
          }),
        },
      });
      return;
    }
    case EventNames.BuddyRequestCreated: {
      const p = BuddyRequestCreatedPayload.safeParse(envelope.payload);
      if (!p.success) return;
      await prisma.notification.create({
        data: {
          userId: p.data.toUserId,
          type: "buddy_request",
          title: "Buddy request received",
          body: `User ${p.data.fromUserId} sent you a buddy request`,
          correlationId: corr,
          metadataJson: JSON.stringify({ requestId: p.data.requestId, fromUserId: p.data.fromUserId }),
        },
      });
      return;
    }
    case EventNames.StudySessionCreated: {
      const p = StudySessionCreatedPayload.safeParse(envelope.payload);
      if (!p.success) return;
      for (const uid of p.data.participantIds) {
        if (uid === p.data.creatorId) continue;
        await prisma.notification.create({
          data: {
            userId: uid,
            type: "session",
            title: "Study session created",
            body: `Session: ${p.data.topic}`,
            correlationId: corr,
            metadataJson: JSON.stringify({ sessionId: p.data.sessionId }),
          },
        });
      }
      return;
    }
    case EventNames.StudySessionJoined: {
      const p = StudySessionJoinedPayload.safeParse(envelope.payload);
      if (!p.success) return;
      if (p.data.userId !== p.data.creatorId) {
        await prisma.notification.create({
          data: {
            userId: p.data.creatorId,
            type: "session",
            title: "Someone joined your session",
            body: `User ${p.data.userId} joined session ${p.data.sessionId}`,
            correlationId: corr,
            metadataJson: JSON.stringify({ sessionId: p.data.sessionId }),
          },
        });
      }
      return;
    }
    case EventNames.StudySessionUpdated: {
      const p = StudySessionUpdatedPayload.safeParse(envelope.payload);
      if (!p.success) return;
      for (const uid of p.data.participantIds) {
        await prisma.notification.create({
          data: {
            userId: uid,
            type: "session",
            title: "Study session updated",
            body: p.data.topic,
            correlationId: corr,
            metadataJson: JSON.stringify({ sessionId: p.data.sessionId }),
          },
        });
      }
      return;
    }
    case EventNames.MessageSent: {
      const p = MessageSentPayload.safeParse(envelope.payload);
      if (!p.success) return;
      for (const uid of p.data.recipientIds) {
        await prisma.notification.create({
          data: {
            userId: uid,
            type: "message",
            title: "New message",
            body: p.data.preview,
            correlationId: corr,
            metadataJson: JSON.stringify({
              conversationId: p.data.conversationId,
              senderId: p.data.senderId,
            }),
          },
        });
      }
      return;
    }
    default:
      return;
  }
}
