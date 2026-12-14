import { Inject, Injectable } from '@nestjs/common';
import {
  KYC_VERIFICATION_REPOSITORY,
  VERIFICATION_PROVIDER,
} from '../ports/kyc.tokens';
import type { KycVerificationRepository } from '../ports/kyc-verification-repository.port';
import type {
  VerificationProvider,
  VerificationWebhookInput,
} from '../ports/verification-provider.port';

export interface ProcessKycWebhookInput {
  provider: string;
  webhook: VerificationWebhookInput;
}

export interface ProcessKycWebhookResult {
  status: 'processed' | 'duplicate' | 'not_found';
}

@Injectable()
export class ProcessKycWebhookUseCase {
  constructor(
    @Inject(VERIFICATION_PROVIDER)
    private readonly verificationProvider: VerificationProvider,

    @Inject(KYC_VERIFICATION_REPOSITORY)
    private readonly verificationRepository: KycVerificationRepository,
  ) {}

  async execute(
    input: ProcessKycWebhookInput,
  ): Promise<ProcessKycWebhookResult> {
    const event = await this.verificationProvider.verifyWebhook(input.webhook);

    const result = await this.verificationRepository.recordWebhookEvent({
      provider: input.provider,
      eventId: event.eventId,
      providerReference: event.providerReference,
      status: event.status,
      reviewedAt: event.reviewedAt,
    });

    return { status: result };
  }
}
