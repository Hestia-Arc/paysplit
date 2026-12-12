import { KycVerification } from '../../domain/entities/kyc-verification.entity';

export interface KycVerificationRepository {
  create(verification: KycVerification): Promise<void>;

  findById(id: string): Promise<KycVerification | null>;

  findLatestByUserId(userId: string): Promise<KycVerification | null>;

  findByProviderReference(
    provider: string,
    providerReference: string,
  ): Promise<KycVerification | null>;

  save(verification: KycVerification): Promise<void>;
}
