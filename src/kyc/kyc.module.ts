import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import {
  KYC_VERIFICATION_REPOSITORY,
  VERIFICATION_PROVIDER,
} from './application/ports/kyc.tokens';

import { StartKycUseCase } from './application/use-cases/start-kyc.use-case';

import { KycVerificationProviderRouter } from './application/services/kyc-verification-provider.router';

import { PrismaKycVerificationRepository } from './infrastructure/persistence/prisma-kyc-verification.repository';

import { DojahVerificationAdapter } from './infrastructure/providers/dojah-verification.adapter';

import { USER_REPOSITORY } from '../auth/application/ports/auth.tokens';

import type { UserRepository } from '../auth/application/ports/user-repository.port';
import type { KycVerificationRepository } from './application/ports/kyc-verification-repository.port';
import { KycController } from './presentation/kyc.controller';
import { ProcessKycWebhookUseCase } from './application/use-cases/process-kyc-webhook.use-case';

@Module({
  imports: [AuthModule],
  controllers: [KycController],

  providers: [
    {
      provide: KYC_VERIFICATION_REPOSITORY,
      useClass: PrismaKycVerificationRepository,
    },
    {
      provide: VERIFICATION_PROVIDER,
      useClass: DojahVerificationAdapter,
    },
    KycVerificationProviderRouter,
    {
      provide: StartKycUseCase,
      useFactory: (
        userRepository: UserRepository,
        verificationRepository: KycVerificationRepository,
        providerRouter: KycVerificationProviderRouter,
      ) =>
        new StartKycUseCase(
          userRepository,
          verificationRepository,
          providerRouter,
        ),
      inject: [
        USER_REPOSITORY,
        KYC_VERIFICATION_REPOSITORY,
        KycVerificationProviderRouter,
        ProcessKycWebhookUseCase,
      ],
    },
  ],
  exports: [KYC_VERIFICATION_REPOSITORY, StartKycUseCase],
})
export class KycModule {}
