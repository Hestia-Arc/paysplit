/*
  Warnings:

  - A unique constraint covering the columns `[userId,id]` on the table `Beneficiary` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[userId,id]` on the table `Wallet` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "SplitRule" DROP CONSTRAINT "SplitRule_beneficiaryId_fkey";

-- DropForeignKey
ALTER TABLE "SplitRule" DROP CONSTRAINT "SplitRule_walletId_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "Beneficiary_userId_id_key" ON "Beneficiary"("userId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Wallet_userId_id_key" ON "Wallet"("userId", "id");

-- AddForeignKey
ALTER TABLE "SplitRule" ADD CONSTRAINT "SplitRule_userId_walletId_fkey" FOREIGN KEY ("userId", "walletId") REFERENCES "Wallet"("userId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SplitRule" ADD CONSTRAINT "SplitRule_userId_beneficiaryId_fkey" FOREIGN KEY ("userId", "beneficiaryId") REFERENCES "Beneficiary"("userId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Ensure split rule amount matches its type.
ALTER TABLE "SplitRule"
ADD CONSTRAINT "SplitRule_amount_check"
CHECK (
    (
        "type" = 'FIXED'
        AND "fixedAmountKobo" IS NOT NULL
        AND "fixedAmountKobo" > 0
        AND "percentage" IS NULL
    )
    OR
    (
        "type" = 'PERCENTAGE'
        AND "fixedAmountKobo" IS NULL
        AND "percentage" IS NOT NULL
        AND "percentage" > 0
        AND "percentage" <= 100
    )
);

-- Ensure split rule has exactly one matching destination.
ALTER TABLE "SplitRule"
ADD CONSTRAINT "SplitRule_destination_check"
CHECK (
    (
        "destinationType" = 'WALLET'
        AND "walletId" IS NOT NULL
        AND "beneficiaryId" IS NULL
    )
    OR
    (
        "destinationType" = 'BENEFICIARY'
        AND "beneficiaryId" IS NOT NULL
        AND "walletId" IS NULL
    )
);