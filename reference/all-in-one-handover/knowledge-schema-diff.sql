-- CreateTable
CREATE TABLE "AgentKnowledgeSource" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "cloud_storage_path" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "mime" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lease" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "error" TEXT,
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "chunkCount" INTEGER NOT NULL DEFAULT 0,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentKnowledgeSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentKnowledgeChunk" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "location" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "terms" TEXT[],

    CONSTRAINT "AgentKnowledgeChunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentKnowledgeEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentKnowledgeEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgentKnowledgeSource_userId_agentId_status_createdAt_idx" ON "AgentKnowledgeSource"("userId", "agentId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AgentKnowledgeSource_userId_agentId_createdAt_idx" ON "AgentKnowledgeSource"("userId", "agentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentKnowledgeSource_userId_agentId_fingerprint_key" ON "AgentKnowledgeSource"("userId", "agentId", "fingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "AgentKnowledgeSource_id_userId_agentId_key" ON "AgentKnowledgeSource"("id", "userId", "agentId");

-- CreateIndex
CREATE INDEX "AgentKnowledgeChunk_userId_agentId_idx" ON "AgentKnowledgeChunk"("userId", "agentId");

-- CreateIndex
CREATE INDEX "AgentKnowledgeChunk_terms_idx" ON "AgentKnowledgeChunk" USING GIN ("terms");

-- CreateIndex
CREATE UNIQUE INDEX "AgentKnowledgeChunk_sourceId_ordinal_key" ON "AgentKnowledgeChunk"("sourceId", "ordinal");

-- CreateIndex
CREATE INDEX "AgentKnowledgeEvent_userId_agentId_createdAt_idx" ON "AgentKnowledgeEvent"("userId", "agentId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentKnowledgeEvent_sourceId_idx" ON "AgentKnowledgeEvent"("sourceId");

-- AddForeignKey
ALTER TABLE "AgentKnowledgeChunk" ADD CONSTRAINT "AgentKnowledgeChunk_sourceId_userId_agentId_fkey" FOREIGN KEY ("sourceId", "userId", "agentId") REFERENCES "AgentKnowledgeSource"("id", "userId", "agentId") ON DELETE CASCADE ON UPDATE CASCADE;

