import { randomUUID } from "crypto";
import { GraphQLError } from "graphql";

export type GatewayContext = {
  token: string | null;
  correlationId: string;
};

export async function restJson<T>(
  baseUrl: string,
  path: string,
  ctx: GatewayContext,
  init: RequestInit = {}
): Promise<T> {
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string>),
    "Content-Type": "application/json",
    "x-correlation-id": ctx.correlationId,
  };
  if (ctx.token) {
    headers.Authorization = `Bearer ${ctx.token}`;
  }
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!res.ok) {
    const msg =
      body &&
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "string"
        ? (body as { error: string }).error
        : `Request failed (${res.status})`;
    throw new GraphQLError(msg, {
      extensions: { status: res.status, body },
    });
  }
  return body as T;
}

export function newCorrelationId(): string {
  return randomUUID();
}
