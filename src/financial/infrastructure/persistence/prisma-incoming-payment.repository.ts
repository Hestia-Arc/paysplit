import { Inject, Injectable } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import type {
  CreateIncomingPaymentInput,
  IncomingPaymentRecord,
  IncomingPaymentRepository,
} from '../../application/ports/incoming-payment-repository.port';

import { Prisma } from '../../../generated/prisma/client';

@Injectable()
export class PrismaIncomingPaymentRepository implements IncomingPaymentRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async create(
    input: CreateIncomingPaymentInput,
  ): Promise<IncomingPaymentRecord> {
    const payment = await this.prisma.incomingPayment.create({
      data: {
        provider: input.provider,
        providerTransactionId: input.providerTransactionId,
        providerRequestReference: input.providerRequestReference ?? null,
        incomeAccountId: input.incomeAccountId,
        amountMinor: input.amountMinor,
        currency: input.currency,
      },
    });

    return this.toRecord(payment);
  }

  async findByProviderTransactionId(
    provider: string,
    providerTransactionId: string,
  ): Promise<IncomingPaymentRecord | null> {
    const payment = await this.prisma.incomingPayment.findUnique({
      where: {
        provider_providerTransactionId: {
          provider,
          providerTransactionId,
        },
      },
    });

    return payment ? this.toRecord(payment) : null;
  }

  async updateStatus(
    id: string,
    status: IncomingPaymentRecord['status'],
    ledgerTransactionReference?: string,
  ): Promise<IncomingPaymentRecord> {
    const payment = await this.prisma.incomingPayment.update({
      where: { id },
      data: {
        status,
        ...(ledgerTransactionReference ? { ledgerTransactionReference } : {}),
      },
    });

    return this.toRecord(payment);
  }

  private toRecord(
    payment: Prisma.IncomingPaymentGetPayload<object>,
  ): IncomingPaymentRecord {
    return {
      id: payment.id,
      provider: payment.provider,
      providerTransactionId: payment.providerTransactionId,
      providerRequestReference: payment.providerRequestReference,
      incomeAccountId: payment.incomeAccountId,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      status: payment.status,
      ledgerTransactionReference: payment.ledgerTransactionReference,
    };
  }
}
