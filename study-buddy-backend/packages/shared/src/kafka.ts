import { Kafka, logLevel, type Producer, type Consumer, type EachMessagePayload } from "kafkajs";
import type { EventEnvelope } from "./events.js";

export function createKafkaClient(brokers: string[]) {
  return new Kafka({
    clientId: "study-buddy",
    brokers,
    logLevel: logLevel.ERROR,
  });
}

export async function connectProducer(kafka: ReturnType<typeof createKafkaClient>): Promise<Producer> {
  const producer = kafka.producer();
  await producer.connect();
  return producer;
}

export async function sendEvent(
  producer: Producer,
  topic: string,
  envelope: EventEnvelope,
  key?: string
): Promise<void> {
  await producer.send({
    topic,
    messages: [
      {
        key: key ?? envelope.correlationId,
        value: JSON.stringify(envelope),
      },
    ],
  });
}

export type MessageHandler = (envelope: EventEnvelope, raw: EachMessagePayload) => Promise<void>;

export type RunConsumerOptions = {
  /** Default false. If true, reads topic from start (dev only; can duplicate notifications). */
  fromBeginning?: boolean;
};

export async function runConsumer(
  kafka: ReturnType<typeof createKafkaClient>,
  groupId: string,
  topics: string[],
  onMessage: MessageHandler,
  options?: RunConsumerOptions
): Promise<Consumer> {
  const fromBeginning = options?.fromBeginning ?? false;
  const consumer = kafka.consumer({ groupId });
  await consumer.connect();
  for (const t of topics) {
    await consumer.subscribe({ topic: t, fromBeginning });
  }
  await consumer.run({
    eachMessage: async (payload) => {
      const str = payload.message.value?.toString();
      if (!str) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(str);
      } catch {
        return;
      }
      const env = parsed as EventEnvelope;
      await onMessage(env, payload);
    },
  });
  return consumer;
}
