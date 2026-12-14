import { randomUUID } from 'node:crypto';

import { KycVerification } from '../../domain/entities/kyc-verification.entity';
import { KycStatus } from '../../domain/enums/kyc-status.enum';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';
import type { KycVerificationRepository } from '../ports/kyc-verification-repository.port';
import type { VerificationProviderRouter } from '../ports/verification-provider-router.port';
import type { VerificationLaunchConfig } from '../ports/verification-provider.port';

import { KycUserNotFoundError } from '../errors/kyc-user-not-found.error';

export interface StartKycInput {
  userId: string;
}

export interface StartKycResult {
  verificationId: string;
  providerReference: string;
  launchConfig: VerificationLaunchConfig;
  status: KycStatus;
}

export class StartKycUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly verificationRepository: KycVerificationRepository,
    private readonly providerRouter: VerificationProviderRouter,
  ) {}

  async execute(input: StartKycInput): Promise<StartKycResult> {
    const user = await this.userRepository.findById(input.userId);

    if (!user) {
      throw new KycUserNotFoundError(input.userId);
    }

    const routedProvider = this.providerRouter.forCountry(user.countryCode);
    const providerReference = randomUUID();

    const session = await routedProvider.provider.createVerificationSession({
      userId: user.id,
      providerReference,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone ?? undefined,
      countryCode: user.countryCode,
    });

    const verification = new KycVerification(
      randomUUID(),
      user.id,
      routedProvider.name,
      providerReference,
      session.status,
      new Date(),
      null,
    );

    await this.verificationRepository.create(verification);

    return {
      verificationId: verification.id,
      providerReference,
      launchConfig: session.launchConfig,
      status: verification.status,
    };
  }
}
