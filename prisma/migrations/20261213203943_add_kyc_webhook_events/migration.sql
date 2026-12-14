-- CreateTable
CREATE TABLE "KycWebhookEvent" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "providerReference" TEXT NOT NULL,
    "verificationId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KycWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KycWebhookEvent_verificationId_idx" ON "KycWebhookEvent"("verificationId");

-- CreateIndex
CREATE UNIQUE INDEX "KycWebhookEvent_provider_eventId_key" ON "KycWebhookEvent"("provider", "eventId");

-- AddForeignKey
ALTER TABLE "KycWebhookEvent" ADD CONSTRAINT "KycWebhookEvent_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "KycVerification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
