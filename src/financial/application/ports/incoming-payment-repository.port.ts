import type { IncomingPaymentStatus } from '../../../generated/prisma/client';

export interface CreateIncomingPaymentInput {
  provider: string;
  providerTransactionId: string;
  providerRequestReference?: string | null;
  incomeAccountId: string;
  amountMinor: bigint;
  currency: string;
}

export interface IncomingPaymentRecord {
  id: string;
  provider: string;
  providerTransactionId: string;
  providerRequestReference: string | null;
  incomeAccountId: string;
  amountMinor: bigint;
  currency: string;
  status: IncomingPaymentStatus;
  ledgerTransactionReference: string | null;
}

export interface IncomingPaymentRepository {
  create(input: CreateIncomingPaymentInput): Promise<IncomingPaymentRecord>;

  findByProviderTransactionId(
    provider: string,
    providerTransactionId: string,
  ): Promise<IncomingPaymentRecord | null>;

  updateStatus(
    id: string,
    status: IncomingPaymentStatus,
    ledgerTransactionReference?: string,
  ): Promise<IncomingPaymentRecord>;
}

export const INCOMING_PAYMENT_REPOSITORY = Symbol(
  'INCOMING_PAYMENT_REPOSITORY',
);
