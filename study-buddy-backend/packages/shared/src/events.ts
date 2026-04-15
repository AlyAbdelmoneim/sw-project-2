import { z } from "zod";

/** Canonical Kafka topic names */
export const Topics = {
  USER_LIFECYCLE: "user.lifecycle",
  USER_PREFERENCES: "user.preferences",
  USER_AVAILABILITY: "user.availability",
  MATCHING_SIGNALS: "matching.signals",
  SESSIONS_LIFECYCLE: "sessions.lifecycle",
} as const;

export const EventNames = {
  UserRegistered: "UserRegistered",
  UserPreferencesUpdated: "UserPreferencesUpdated",
  AvailabilityUpdated: "AvailabilityUpdated",
  MatchIdentified: "MatchIdentified",
  BuddyRequestCreated: "BuddyRequestCreated",
  StudySessionCreated: "StudySessionCreated",
  StudySessionJoined: "StudySessionJoined",
  StudySessionUpdated: "StudySessionUpdated",
  MessageSent: "MessageSent",
} as const;

export type EventName = (typeof EventNames)[keyof typeof EventNames];

const baseEnvelope = z.object({
  eventName: z.string(),
  timestamp: z.string(),
  producer: z.string(),
  correlationId: z.string().uuid(),
  payload: z.unknown(),
});

export type EventEnvelope<T = unknown> = {
  eventName: EventName | string;
  timestamp: string;
  producer: string;
  correlationId: string;
  payload: T;
};

export function createEnvelope<T>(
  eventName: EventName | string,
  producer: string,
  correlationId: string,
  payload: T
): EventEnvelope<T> {
  return {
    eventName,
    timestamp: new Date().toISOString(),
    producer,
    correlationId,
    payload,
  };
}

export function parseEnvelope(raw: unknown): EventEnvelope {
  return baseEnvelope.parse(raw) as EventEnvelope;
}

export const UserRegisteredPayload = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
});

export const UserPreferencesUpdatedPayload = z.object({
  userId: z.string().uuid(),
  studyPace: z.string().nullable().optional(),
  studyMode: z.string().nullable().optional(),
  groupSize: z.number().nullable().optional(),
  studyStyle: z.string().nullable().optional(),
  courses: z
    .array(z.object({ code: z.string(), name: z.string() }))
    .optional()
    .default([]),
  topics: z
    .array(z.object({ label: z.string() }))
    .optional()
    .default([]),
});

export const AvailabilityUpdatedPayload = z.object({
  userId: z.string().uuid(),
  slots: z
    .array(
      z.object({
        dayOfWeek: z.number(),
        startMinutes: z.number(),
        endMinutes: z.number(),
      })
    )
    .optional()
    .default([]),
});

export const MatchIdentifiedPayload = z.object({
  userId: z.string().uuid(),
  matchedUserId: z.string().uuid(),
  score: z.number(),
  explanations: z.array(z.string()),
});

export const BuddyRequestCreatedPayload = z.object({
  requestId: z.string().uuid(),
  fromUserId: z.string().uuid(),
  toUserId: z.string().uuid(),
});

export const StudySessionCreatedPayload = z.object({
  sessionId: z.string().uuid(),
  creatorId: z.string().uuid(),
  participantIds: z.array(z.string().uuid()),
  topic: z.string(),
});

export const StudySessionJoinedPayload = z.object({
  sessionId: z.string().uuid(),
  userId: z.string().uuid(),
  creatorId: z.string().uuid(),
});

export const StudySessionUpdatedPayload = z.object({
  sessionId: z.string().uuid(),
  creatorId: z.string().uuid(),
  participantIds: z.array(z.string().uuid()),
  topic: z.string(),
});

export const MessageSentPayload = z.object({
  conversationId: z.string().uuid(),
  senderId: z.string().uuid(),
  recipientIds: z.array(z.string().uuid()),
  preview: z.string(),
});
