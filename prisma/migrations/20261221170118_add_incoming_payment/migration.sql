-- CreateEnum
CREATE TYPE "IncomingPaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "IncomingPayment" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerTransactionId" TEXT NOT NULL,
    "providerRequestReference" TEXT,
    "incomeAccountId" TEXT NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "status" "IncomingPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "ledgerTransactionReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncomingPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IncomingPayment_ledgerTransactionReference_key" ON "IncomingPayment"("ledgerTransactionReference");

-- CreateIndex
CREATE INDEX "IncomingPayment_incomeAccountId_status_idx" ON "IncomingPayment"("incomeAccountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "IncomingPayment_provider_providerTransactionId_key" ON "IncomingPayment"("provider", "providerTransactionId");

-- CreateIndex
CREATE INDEX "IncomeAccount_provider_providerRequestReference_idx" ON "IncomeAccount"("provider", "providerRequestReference");

-- AddForeignKey
ALTER TABLE "IncomingPayment" ADD CONSTRAINT "IncomingPayment_incomeAccountId_fkey" FOREIGN KEY ("incomeAccountId") REFERENCES "IncomeAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
