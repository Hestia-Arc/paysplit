import { KycVerification } from '../../domain/entities/kyc-verification.entity';
import { KycStatus } from '../../domain/enums/kyc-status.enum';

export interface RecordKycWebhookInput {
  provider: string;
  eventId: string;
  providerReference: string;
  status: KycStatus;
  reviewedAt?: Date;
}

export type RecordKycWebhookResult = 'processed' | 'duplicate' | 'not_found';

export interface KycVerificationRepository {
  create(verification: KycVerification): Promise<void>;

  findById(id: string): Promise<KycVerification | null>;

  findLatestByUserId(userId: string): Promise<KycVerification | null>;

  findByProviderReference(
    provider: string,
    providerReference: string,
  ): Promise<KycVerification | null>;

  save(verification: KycVerification): Promise<void>;

  recordWebhookEvent(
    input: RecordKycWebhookInput,
  ): Promise<RecordKycWebhookResult>;
}
