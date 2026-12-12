import { KycStatus } from '../../domain/enums/kyc-status.enum';

export interface StartKycInput {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  countryCode: string;
}

export interface VerificationSession {
  providerReference: string;
  hostedUrl: string;
  status: KycStatus;
}

export interface VerificationStatusResult {
  providerReference: string;
  status: KycStatus;
  reviewedAt?: Date;
}

export interface VerificationWebhookInput {
  rawBody: Buffer;
  headers: Record<string, string | string[] | undefined>;
}

export interface VerificationWebhookEvent {
  eventId: string;
  providerReference: string;
  status: KycStatus;
  reviewedAt?: Date;
}

export interface VerificationProvider {
  createVerificationSession(input: StartKycInput): Promise<VerificationSession>;

  getStatus(providerReference: string): Promise<VerificationStatusResult>;

  verifyWebhook(
    input: VerificationWebhookInput,
  ): Promise<VerificationWebhookEvent>;
}
