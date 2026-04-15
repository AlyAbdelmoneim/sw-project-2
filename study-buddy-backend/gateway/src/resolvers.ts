import { GraphQLError } from "graphql";
import { serviceUrl } from "./config.js";
import { restJson, type GatewayContext, newCorrelationId } from "./http.js";

function requireAuth(ctx: GatewayContext): asserts ctx is GatewayContext & { token: string } {
  if (!ctx.token) {
    throw new GraphQLError("Unauthorized", { extensions: { code: "UNAUTHENTICATED" } });
  }
}

export const resolvers = {
  Query: {
    health: () => ({ ok: true, gateway: "study-buddy-gateway" }),
    me: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("USER"), "/me", context);
    },
    profile: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("PROFILE"), "/profile", context);
    },
    availability: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("AVAILABILITY"), "/availability", context);
    },
    recommendedStudyBuddies: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("MATCHING"), "/recommendations", context);
    },
    matchDetails: async (
      _: unknown,
      { matchedUserId }: { matchedUserId: string },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(
        serviceUrl("MATCHING"),
        `/recommendations/${encodeURIComponent(matchedUserId)}`,
        context
      );
    },
    buddyRequestsIncoming: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("MATCHING"), "/buddy-requests/incoming", context);
    },
    buddyRequestsOutgoing: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("MATCHING"), "/buddy-requests/outgoing", context);
    },
    studySessions: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("SESSION"), "/sessions", context);
    },
    notifications: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("NOTIFICATION"), "/notifications", context);
    },
    conversations: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      return restJson(serviceUrl("MESSAGING"), "/conversations", context);
    },
    messages: async (
      _: unknown,
      { conversationId }: { conversationId: string },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(
        serviceUrl("MESSAGING"),
        `/conversations/${encodeURIComponent(conversationId)}/messages`,
        context
      );
    },
  },
  Mutation: {
    register: async (
      _: unknown,
      { input }: { input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      const ctx = { ...context, correlationId: newCorrelationId() };
      return restJson(serviceUrl("USER"), "/register", ctx, {
        method: "POST",
        body: JSON.stringify(input),
      });
    },
    login: async (
      _: unknown,
      { input }: { input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      const ctx = { ...context, correlationId: newCorrelationId() };
      return restJson(serviceUrl("USER"), "/login", ctx, {
        method: "POST",
        body: JSON.stringify(input),
      });
    },
    updateMe: async (
      _: unknown,
      { input }: { input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(serviceUrl("USER"), "/me", context, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
    },
    updateProfile: async (
      _: unknown,
      { input }: { input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(serviceUrl("PROFILE"), "/profile", context, {
        method: "PUT",
        body: JSON.stringify(input),
      });
    },
    createAvailabilitySlot: async (
      _: unknown,
      { input }: { input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(serviceUrl("AVAILABILITY"), "/availability", context, {
        method: "POST",
        body: JSON.stringify(input),
      });
    },
    updateAvailabilitySlot: async (
      _: unknown,
      { id, input }: { id: string; input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(
        serviceUrl("AVAILABILITY"),
        `/availability/${encodeURIComponent(id)}`,
        context,
        {
          method: "PATCH",
          body: JSON.stringify(input),
        }
      );
    },
    deleteAvailabilitySlot: async (_: unknown, { id }: { id: string }, context: GatewayContext) => {
      requireAuth(context);
      await restJson(serviceUrl("AVAILABILITY"), `/availability/${encodeURIComponent(id)}`, context, {
        method: "DELETE",
      });
      return true;
    },
    sendBuddyRequest: async (
      _: unknown,
      { toUserId }: { toUserId: string },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(serviceUrl("MATCHING"), "/buddy-requests", context, {
        method: "POST",
        body: JSON.stringify({ toUserId }),
      });
    },
    acceptBuddyRequest: async (_: unknown, { id }: { id: string }, context: GatewayContext) => {
      requireAuth(context);
      return restJson(
        serviceUrl("MATCHING"),
        `/buddy-requests/${encodeURIComponent(id)}/accept`,
        context,
        { method: "PATCH" }
      );
    },
    rejectBuddyRequest: async (_: unknown, { id }: { id: string }, context: GatewayContext) => {
      requireAuth(context);
      return restJson(
        serviceUrl("MATCHING"),
        `/buddy-requests/${encodeURIComponent(id)}/reject`,
        context,
        { method: "PATCH" }
      );
    },
    createStudySession: async (
      _: unknown,
      { input }: { input: Record<string, unknown> },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(serviceUrl("SESSION"), "/sessions", context, {
        method: "POST",
        body: JSON.stringify(input),
      });
    },
    joinStudySession: async (
      _: unknown,
      { sessionId, contactSnapshot }: { sessionId: string; contactSnapshot?: string | null },
      context: GatewayContext
    ) => {
      requireAuth(context);
      await restJson(
        serviceUrl("SESSION"),
        `/sessions/${encodeURIComponent(sessionId)}/join`,
        context,
        {
          method: "POST",
          body: JSON.stringify({ contactSnapshot: contactSnapshot ?? undefined }),
        }
      );
      return true;
    },
    leaveStudySession: async (_: unknown, { sessionId }: { sessionId: string }, context: GatewayContext) => {
      requireAuth(context);
      await restJson(
        serviceUrl("SESSION"),
        `/sessions/${encodeURIComponent(sessionId)}/leave`,
        context,
        { method: "POST" }
      );
      return true;
    },
    cancelStudySession: async (_: unknown, { sessionId }: { sessionId: string }, context: GatewayContext) => {
      requireAuth(context);
      return restJson(
        serviceUrl("SESSION"),
        `/sessions/${encodeURIComponent(sessionId)}/cancel`,
        context,
        { method: "POST" }
      );
    },
    markNotificationRead: async (_: unknown, { id }: { id: string }, context: GatewayContext) => {
      requireAuth(context);
      return restJson(
        serviceUrl("NOTIFICATION"),
        `/notifications/${encodeURIComponent(id)}/read`,
        context,
        { method: "PATCH" }
      );
    },
    markAllNotificationsRead: async (_: unknown, __: unknown, context: GatewayContext) => {
      requireAuth(context);
      await restJson(serviceUrl("NOTIFICATION"), "/notifications/read-all", context, {
        method: "POST",
      });
      return true;
    },
    openOrCreateConversation: async (
      _: unknown,
      { otherUserId }: { otherUserId: string },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(serviceUrl("MESSAGING"), "/conversations", context, {
        method: "POST",
        body: JSON.stringify({ otherUserId }),
      });
    },
    sendMessage: async (
      _: unknown,
      { conversationId, body }: { conversationId: string; body: string },
      context: GatewayContext
    ) => {
      requireAuth(context);
      return restJson(
        serviceUrl("MESSAGING"),
        `/conversations/${encodeURIComponent(conversationId)}/messages`,
        context,
        { method: "POST", body: JSON.stringify({ body }) }
      );
    },
  },
};
