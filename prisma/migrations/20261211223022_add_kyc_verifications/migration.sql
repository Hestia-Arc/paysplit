-- Rename VERIFIED to APPROVED without recreating the enum.
ALTER TYPE "public"."KycStatus"
RENAME VALUE 'VERIFIED' TO 'APPROVED';

-- CreateTable
CREATE TABLE "KycVerification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerReference" TEXT,
    "status" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KycVerification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KycVerification_userId_idx"
ON "KycVerification"("userId");

-- CreateIndex
CREATE INDEX "KycVerification_userId_status_idx"
ON "KycVerification"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "KycVerification_provider_providerReference_key"
ON "KycVerification"("provider", "providerReference");

-- AddForeignKey
ALTER TABLE "KycVerification"
ADD CONSTRAINT "KycVerification_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;