-- CreateTable
CREATE TABLE "PreferenceSnapshot" (
    "userId" TEXT NOT NULL,
    "studyPace" TEXT,
    "studyMode" TEXT,
    "groupSize" INTEGER,
    "studyStyle" TEXT,
    "coursesJson" TEXT NOT NULL DEFAULT '[]',
    "topicsJson" TEXT NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PreferenceSnapshot_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "AvailabilitySnapshot" (
    "userId" TEXT NOT NULL,
    "slotsJson" TEXT NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AvailabilitySnapshot_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "MatchCandidate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchedUserId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "explanationsJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuddyRequest" (
    "id" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuddyRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MatchCandidate_userId_matchedUserId_key" ON "MatchCandidate"("userId", "matchedUserId");

-- CreateIndex
CREATE INDEX "MatchCandidate_userId_idx" ON "MatchCandidate"("userId");

-- CreateIndex
CREATE INDEX "BuddyRequest_toUserId_idx" ON "BuddyRequest"("toUserId");

-- CreateIndex
CREATE INDEX "BuddyRequest_fromUserId_idx" ON "BuddyRequest"("fromUserId");
