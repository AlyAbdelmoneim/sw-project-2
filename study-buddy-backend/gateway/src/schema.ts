import { gql } from "graphql-tag";

export const typeDefs = gql`
  type Health {
    ok: Boolean!
    gateway: String!
  }

  type User {
    id: ID!
    email: String!
    name: String!
    university: String
    academicYear: String
    contactEmail: String
    contactPhone: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Course {
    id: ID!
    code: String!
    name: String!
  }

  type Topic {
    id: ID!
    label: String!
  }

  type Profile {
    id: ID!
    userId: ID!
    studyPace: String
    studyMode: String
    groupSize: Int
    studyStyle: String
    courses: [Course!]!
    topics: [Topic!]!
  }

  type AvailabilitySlot {
    id: ID!
    userId: ID!
    dayOfWeek: Int!
    startMinutes: Int!
    endMinutes: Int!
  }

  type MatchRecommendation {
    matchedUserId: ID!
    score: Float!
    explanations: [String!]!
  }

  type BuddyRequest {
    id: ID!
    fromUserId: ID!
    toUserId: ID!
    status: String!
    createdAt: String!
  }

  type StudySession {
    id: ID!
    creatorId: ID!
    topic: String!
    startsAt: String!
    durationMinutes: Int!
    sessionType: String!
    roomOrLink: String
    creatorContact: String
    cancelled: Boolean!
    createdAt: String!
  }

  type Notification {
    id: ID!
    userId: ID!
    type: String!
    title: String!
    body: String!
    read: Boolean!
    correlationId: String
    metadataJson: String
    createdAt: String!
  }

  type Conversation {
    id: ID!
    createdAt: String!
  }

  type Message {
    id: ID!
    conversationId: ID!
    senderId: ID!
    body: String!
    createdAt: String!
  }

  input RegisterInput {
    email: String!
    password: String!
    name: String!
    university: String
    academicYear: String
    contactEmail: String
    contactPhone: String
  }

  input LoginInput {
    email: String!
    password: String!
  }

  input UpdateMeInput {
    name: String
    university: String
    academicYear: String
    contactEmail: String
    contactPhone: String
  }

  input CourseInput {
    code: String!
    name: String!
  }

  input TopicInput {
    label: String!
  }

  input ProfileInput {
    studyPace: String
    studyMode: String
    groupSize: Int
    studyStyle: String
    courses: [CourseInput!]
    topics: [TopicInput!]
  }

  input AvailabilityInput {
    dayOfWeek: Int!
    startMinutes: Int!
    endMinutes: Int!
  }

  input CreateSessionInput {
    topic: String!
    startsAt: String!
    durationMinutes: Int!
    sessionType: String!
    roomOrLink: String
    creatorContact: String
    participantUserIds: [ID!]
  }

  type Query {
    health: Health!
    me: User
    profile: Profile
    availability: [AvailabilitySlot!]!
    recommendedStudyBuddies: [MatchRecommendation!]!
    matchDetails(matchedUserId: ID!): MatchRecommendation
    buddyRequestsIncoming: [BuddyRequest!]!
    buddyRequestsOutgoing: [BuddyRequest!]!
    studySessions: [StudySession!]!
    notifications: [Notification!]!
    conversations: [Conversation!]!
    messages(conversationId: ID!): [Message!]!
  }

  type Mutation {
    register(input: RegisterInput!): AuthPayload!
    login(input: LoginInput!): AuthPayload!
    updateMe(input: UpdateMeInput!): User!
    updateProfile(input: ProfileInput!): Profile!
    createAvailabilitySlot(input: AvailabilityInput!): AvailabilitySlot!
    updateAvailabilitySlot(id: ID!, input: AvailabilityInput!): AvailabilitySlot!
    deleteAvailabilitySlot(id: ID!): Boolean!
    sendBuddyRequest(toUserId: ID!): BuddyRequest!
    acceptBuddyRequest(id: ID!): BuddyRequest!
    rejectBuddyRequest(id: ID!): BuddyRequest!
    createStudySession(input: CreateSessionInput!): StudySession!
    joinStudySession(sessionId: ID!, contactSnapshot: String): Boolean!
    leaveStudySession(sessionId: ID!): Boolean!
    cancelStudySession(sessionId: ID!): StudySession!
    markNotificationRead(id: ID!): Notification!
    markAllNotificationsRead: Boolean!
    openOrCreateConversation(otherUserId: ID!): Conversation!
    sendMessage(conversationId: ID!, body: String!): Message!
  }
`;
