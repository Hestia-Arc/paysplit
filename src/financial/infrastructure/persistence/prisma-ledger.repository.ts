import { Inject, Injectable } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import { LedgerEntryDirection } from '../../domain/entities/ledger-entry.entity';
import type { LedgerRepository } from '../../application/ports/ledger-repository.port';
import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';

@Injectable()
export class PrismaLedgerRepository implements LedgerRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async save(transaction: LedgerTransaction): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const accountIds = [
        ...new Set(transaction.entries.map((entry) => entry.accountId)),
      ];

      const accounts = await tx.ledgerAccount.findMany({
        where: {
          id: { in: accountIds },
        },
        select: {
          id: true,
          currency: true,
        },
      });

      if (accounts.length !== accountIds.length) {
        throw new Error('One or more ledger accounts do not exist');
      }

      const accountCurrencies = new Map(
        accounts.map((account) => [account.id, account.currency]),
      );

      for (const entry of transaction.entries) {
        const accountCurrency = accountCurrencies.get(entry.accountId);

        if (accountCurrency !== transaction.currency) {
          throw new Error(
            `Ledger account currency mismatch for account ${entry.accountId}`,
          );
        }
      }

      await tx.ledgerTransaction.create({
        data: {
          reference: transaction.reference,
          description: transaction.description ?? null,
          currency: transaction.currency,
          entries: {
            create: transaction.entries.map((entry) => ({
              accountId: entry.accountId,
              direction:
                entry.direction === LedgerEntryDirection.DEBIT
                  ? 'DEBIT'
                  : 'CREDIT',
              amountMinor: entry.amount.amountMinor,
            })),
          },
        },
      });
    });
  }
}
