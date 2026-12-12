import { Module } from '@nestjs/common';
import { KYC_VERIFICATION_REPOSITORY } from './application/ports/kyc.tokens';
import { PrismaKycVerificationRepository } from './infrastructure/persistence/prisma-kyc-verification.repository';

@Module({
  providers: [
    {
      provide: KYC_VERIFICATION_REPOSITORY,
      useClass: PrismaKycVerificationRepository,
    },
  ],
  exports: [KYC_VERIFICATION_REPOSITORY],
})
export class KycModule {}
