-- CreateEnum
CREATE TYPE "IncomeAccountStatus" AS ENUM ('PENDING', 'ACTIVE', 'FAILED');

-- CreateTable
CREATE TABLE "IncomeAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerReference" TEXT,
    "accountNumber" TEXT,
    "accountName" TEXT,
    "bankName" TEXT,
    "currency" TEXT NOT NULL,
    "status" "IncomeAccountStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncomeAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IncomeAccount_userId_status_idx" ON "IncomeAccount"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "IncomeAccount_userId_currency_key" ON "IncomeAccount"("userId", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "IncomeAccount_provider_providerReference_key" ON "IncomeAccount"("provider", "providerReference");

-- AddForeignKey
ALTER TABLE "IncomeAccount" ADD CONSTRAINT "IncomeAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
