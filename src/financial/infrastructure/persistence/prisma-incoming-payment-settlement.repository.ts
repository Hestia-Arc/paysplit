import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import type { IncomingPaymentRecord } from '../../application/ports/incoming-payment-repository.port';

import type {
  IncomingPaymentSettlementRepository,
  SettleIncomingPaymentInput,
} from '../../application/ports/incoming-payment-settlement-repository.port';

import { LedgerEntryDirection } from '../../domain/entities/ledger-entry.entity';

@Injectable()
export class PrismaIncomingPaymentSettlementRepository implements IncomingPaymentSettlementRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async settle(
    input: SettleIncomingPaymentInput,
  ): Promise<IncomingPaymentRecord> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.incomingPayment.findUnique({
          where: {
            provider_providerTransactionId: {
              provider: input.payment.provider,
              providerTransactionId: input.payment.providerTransactionId,
            },
          },
        });

        if (existing) {
          if (
            existing.status === 'COMPLETED' &&
            existing.ledgerTransactionReference ===
              input.ledgerTransaction.reference
          ) {
            return this.toRecord(existing);
          }

          throw new Error(
            'Incoming payment already exists but is not completed',
          );
        }

        if (input.payment.currency !== input.ledgerTransaction.currency) {
          throw new Error('Payment and ledger currencies do not match');
        }

        if (input.ledgerTransaction.entries.length !== 2) {
          throw new Error(
            'Incoming payment settlement requires exactly two ledger entries',
          );
        }

        const debit = input.ledgerTransaction.entries.find(
          (entry) => entry.direction === LedgerEntryDirection.DEBIT,
        );

        const credit = input.ledgerTransaction.entries.find(
          (entry) => entry.direction === LedgerEntryDirection.CREDIT,
        );

        if (
          !debit ||
          !credit ||
          debit.amount.amountMinor !== input.payment.amountMinor ||
          credit.amount.amountMinor !== input.payment.amountMinor
        ) {
          throw new Error(
            'Ledger entries must match the incoming payment amount',
          );
        }

        const accounts = await tx.ledgerAccount.findMany({
          where: {
            id: {
              in: [debit.accountId, credit.accountId],
            },
          },
          select: {
            id: true,
            type: true,
            currency: true,
          },
        });

        if (accounts.length !== 2) {
          throw new Error('One or more ledger accounts do not exist');
        }

        const debitAccount = accounts.find(
          (account) => account.id === debit.accountId,
        );

        const creditAccount = accounts.find(
          (account) => account.id === credit.accountId,
        );

        if (
          debitAccount?.type !== 'EXTERNAL_CLEARING' ||
          creditAccount?.type !== 'WALLET'
        ) {
          throw new Error('Invalid incoming payment ledger accounts');
        }

        if (
          accounts.some(
            (account) => account.currency !== input.payment.currency,
          )
        ) {
          throw new Error('Ledger account currency mismatch');
        }

        const payment = await tx.incomingPayment.create({
          data: {
            provider: input.payment.provider,
            providerTransactionId: input.payment.providerTransactionId,
            providerRequestReference:
              input.payment.providerRequestReference ?? null,
            incomeAccountId: input.payment.incomeAccountId,
            amountMinor: input.payment.amountMinor,
            currency: input.payment.currency,
            status: 'PROCESSING',
          },
        });

        await tx.ledgerTransaction.create({
          data: {
            reference: input.ledgerTransaction.reference,
            description: input.ledgerTransaction.description ?? null,
            currency: input.ledgerTransaction.currency,
            entries: {
              create: input.ledgerTransaction.entries.map((entry) => ({
                accountId: entry.accountId,
                direction: entry.direction,
                amountMinor: entry.amount.amountMinor,
              })),
            },
          },
        });

        const completedPayment = await tx.incomingPayment.update({
          where: { id: payment.id },
          data: {
            status: 'COMPLETED',
            ledgerTransactionReference: input.ledgerTransaction.reference,
          },
        });

        return this.toRecord(completedPayment);
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.incomingPayment.findUnique({
          where: {
            provider_providerTransactionId: {
              provider: input.payment.provider,
              providerTransactionId: input.payment.providerTransactionId,
            },
          },
        });

        if (
          existing?.status === 'COMPLETED' &&
          existing.ledgerTransactionReference ===
            input.ledgerTransaction.reference
        ) {
          return this.toRecord(existing);
        }
      }

      throw error;
    }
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
