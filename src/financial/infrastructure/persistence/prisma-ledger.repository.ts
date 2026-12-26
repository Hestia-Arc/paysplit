import { Inject, Injectable } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import { LedgerEntryDirection } from '../../domain/entities/ledger-entry.entity';
import type { LedgerRepository } from '../../application/ports/ledger-repository.port';
import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';
import { Money } from '../../domain/value-objects/money';

import type { TransferBetweenWalletsInput } from '../../application/ports/ledger-repository.port';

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

  async transferBetweenWallets(
    input: TransferBetweenWalletsInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (input.sourceAccountId === input.destinationAccountId) {
        throw new Error('Source and destination accounts must be different');
      }

      if (input.amount.amountMinor <= 0n) {
        throw new Error('Transfer amount must be positive');
      }

      // Lock the source account to prevent concurrent spending.
      const lockedAccounts = await tx.$queryRaw<
        Array<{ id: string; currency: string; type: string }>
      >`
      SELECT id, currency, type
      FROM "LedgerAccount"
      WHERE id = ${input.sourceAccountId}
      FOR UPDATE
    `;

      const sourceAccount = lockedAccounts[0];

      if (!sourceAccount) {
        throw new Error('Source ledger account does not exist');
      }

      const destinationAccount = await tx.ledgerAccount.findUnique({
        where: { id: input.destinationAccountId },
        select: {
          id: true,
          currency: true,
          type: true,
        },
      });

      if (!destinationAccount) {
        throw new Error('Destination ledger account does not exist');
      }

      if (
        sourceAccount.type !== 'WALLET' ||
        destinationAccount.type !== 'WALLET'
      ) {
        throw new Error('Both accounts must be wallet accounts');
      }

      if (
        sourceAccount.currency !== input.amount.currency ||
        destinationAccount.currency !== input.amount.currency
      ) {
        throw new Error('Transfer currency mismatch');
      }

      const totals = await tx.ledgerEntry.groupBy({
        by: ['direction'],
        where: { accountId: input.sourceAccountId },
        _sum: { amountMinor: true },
      });

      let credits = 0n;
      let debits = 0n;

      for (const total of totals) {
        const amount = total._sum.amountMinor ?? 0n;

        if (total.direction === 'CREDIT') {
          credits = amount;
        } else {
          debits = amount;
        }
      }

      const balance = credits - debits;

      if (balance < input.amount.amountMinor) {
        throw new Error('Insufficient wallet balance');
      }

      await tx.ledgerTransaction.create({
        data: {
          reference: input.reference,
          description: input.description ?? null,
          currency: input.amount.currency,
          entries: {
            create: [
              {
                accountId: input.sourceAccountId,
                direction: 'DEBIT',
                amountMinor: input.amount.amountMinor,
              },
              {
                accountId: input.destinationAccountId,
                direction: 'CREDIT',
                amountMinor: input.amount.amountMinor,
              },
            ],
          },
        },
      });
    });
  }

  async getWalletBalance(accountId: string): Promise<Money | null> {
    const account = await this.prisma.ledgerAccount.findUnique({
      where: { id: accountId },
      select: { currency: true, type: true },
    });

    if (!account) {
      return null;
    }

    if (account.type !== 'WALLET') {
      throw new Error(
        'Balance calculation is only supported for wallet accounts',
      );
    }

    const totals = await this.prisma.ledgerEntry.groupBy({
      by: ['direction'],
      where: { accountId },
      _sum: { amountMinor: true },
    });

    let totalCredits = 0n;
    let totalDebits = 0n;

    for (const total of totals) {
      const amount = total._sum.amountMinor ?? 0n;

      if (total.direction === 'CREDIT') {
        totalCredits = amount;
      } else {
        totalDebits = amount;
      }
    }

    return Money.of(totalCredits - totalDebits, account.currency);
  }

  async getOrCreateExternalClearingAccount(currency: string): Promise<string> {
    const normalizedCurrency = currency.trim().toUpperCase();

    if (!normalizedCurrency) {
      throw new Error('Currency is required');
    }

    const code = `EXTERNAL-CLEARING-${normalizedCurrency}`;

    const account = await this.prisma.ledgerAccount.upsert({
      where: { code },
      create: {
        code,
        name: `External Clearing - ${normalizedCurrency}`,
        type: 'EXTERNAL_CLEARING',
        currency: normalizedCurrency,
      },
      update: {},
      select: {
        id: true,
        type: true,
        currency: true,
      },
    });

    if (
      account.type !== 'EXTERNAL_CLEARING' ||
      account.currency !== normalizedCurrency
    ) {
      throw new Error('Existing clearing account configuration is invalid');
    }

    return account.id;
  }
}
