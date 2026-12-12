
BEGIN;

-- Rename the existing enum, which contains the accidental value.
ALTER TYPE "public"."KycStatus"
RENAME TO "KycStatus_old";

-- Recreate it with only PaySplit's valid statuses.
CREATE TYPE "public"."KycStatus" AS ENUM (
    'PENDING',
    'IN_REVIEW',
    'APPROVED',
    'REJECTED'
);

-- Remove defaults temporarily so PostgreSQL can convert the columns.
ALTER TABLE "User"
ALTER COLUMN "kycStatus" DROP DEFAULT;

ALTER TABLE "KycVerification"
ALTER COLUMN "status" DROP DEFAULT;

-- Convert both columns to the corrected enum type.
ALTER TABLE "User"
ALTER COLUMN "kycStatus"
TYPE "public"."KycStatus"
USING ("kycStatus"::text::"public"."KycStatus");

ALTER TABLE "KycVerification"
ALTER COLUMN "status"
TYPE "public"."KycStatus"
USING ("status"::text::"public"."KycStatus");

-- Restore their original defaults.
ALTER TABLE "User"
ALTER COLUMN "kycStatus"
SET DEFAULT 'PENDING'::"public"."KycStatus";

ALTER TABLE "KycVerification"
ALTER COLUMN "status"
SET DEFAULT 'PENDING'::"public"."KycStatus";

-- Remove the old enum type.
DROP TYPE "public"."KycStatus_old";

COMMIT;
