# Kafka event examples

Topics (see `@study-buddy/shared`):

- `user.lifecycle` — registration
- `user.preferences` — profile / study preferences
- `user.availability` — weekly slots
- `matching.signals` — matches, buddy requests, optional `MessageSent`
- `sessions.lifecycle` — study sessions

## UserRegistered

```json
{
  "eventName": "UserRegistered",
  "timestamp": "2026-04-14T12:00:00.000Z",
  "producer": "user-service",
  "correlationId": "11111111-1111-1111-1111-111111111111",
  "payload": {
    "userId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "email": "student@uni.edu"
  }
}
```

## UserPreferencesUpdated

```json
{
  "eventName": "UserPreferencesUpdated",
  "timestamp": "2026-04-14T12:01:00.000Z",
  "producer": "profile-service",
  "correlationId": "22222222-2222-2222-2222-222222222222",
  "payload": {
    "userId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "studyPace": "steady",
    "studyMode": "online",
    "groupSize": 3,
    "studyStyle": "discussion",
    "courses": [{ "code": "CS101", "name": "Intro CS" }],
    "topics": [{ "label": "Sorting" }]
  }
}
```

## AvailabilityUpdated

```json
{
  "eventName": "AvailabilityUpdated",
  "timestamp": "2026-04-14T12:02:00.000Z",
  "producer": "availability-service",
  "correlationId": "33333333-3333-3333-3333-333333333333",
  "payload": {
    "userId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "slots": [
      { "dayOfWeek": 1, "startMinutes": 540, "endMinutes": 720 }
    ]
  }
}
```

## MatchIdentified

```json
{
  "eventName": "MatchIdentified",
  "timestamp": "2026-04-14T12:03:00.000Z",
  "producer": "matching-service",
  "correlationId": "44444444-4444-4444-4444-444444444444",
  "payload": {
    "userId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "matchedUserId": "bbbbbbbb-cccc-dddd-eeee-ffffffffffff",
    "score": 78,
    "explanations": ["Shared course(s): CS101", "Overlapping availability (~120 min)"]
  }
}
```

## StudySessionCreated

```json
{
  "eventName": "StudySessionCreated",
  "timestamp": "2026-04-14T12:04:00.000Z",
  "producer": "session-service",
  "correlationId": "55555555-5555-5555-5555-555555555555",
  "payload": {
    "sessionId": "cccccccc-dddd-eeee-ffff-000000000001",
    "creatorId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "participantIds": [
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      "bbbbbbbb-cccc-dddd-eeee-ffffffffffff"
    ],
    "topic": "Exam review"
  }
}
```
