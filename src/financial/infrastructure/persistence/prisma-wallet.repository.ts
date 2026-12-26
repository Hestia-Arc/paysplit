import { Inject, Injectable } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import type {
  CreatedWallet,
  CreateWalletInput,
  WalletRepository,
  WalletWithLedgerAccount,
} from '../../application/ports/wallet-repository.port';
import { randomUUID } from 'node:crypto';

@Injectable()
export class PrismaWalletRepository implements WalletRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async createWithLedgerAccount(
    input: CreateWalletInput,
  ): Promise<CreatedWallet> {
    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.create({
        data: {
          userId: input.userId,
          name: input.name,
          currency: input.currency,
          ledgerAccount: {
            create: {
              code: `WALLET-${randomUUID()}`,
              name: input.name,
              type: 'WALLET',
              currency: input.currency,
            },
          },
        },
        include: {
          ledgerAccount: true,
        },
      });

      if (!wallet.ledgerAccount) {
        throw new Error('Wallet ledger account creation failed');
      }

      return {
        id: wallet.id,
        userId: wallet.userId,
        name: wallet.name,
        currency: wallet.currency,
        status: wallet.status,
        ledgerAccount: {
          id: wallet.ledgerAccount.id,
          code: wallet.ledgerAccount.code,
          name: wallet.ledgerAccount.name,
          type: 'WALLET',
          currency: wallet.ledgerAccount.currency,
        },
      };
    });
  }

  async findByUserAndCurrency(
    userId: string,
    currency: string,
  ): Promise<WalletWithLedgerAccount | null> {
    const wallet = await this.prisma.wallet.findFirst({
      where: {
        userId,
        currency,
      },
      include: {
        ledgerAccount: true,
      },
    });

    if (!wallet?.ledgerAccount) {
      return null;
    }

    return {
      id: wallet.id,
      userId: wallet.userId,
      currency: wallet.currency,
      status: wallet.status,
      ledgerAccount: {
        id: wallet.ledgerAccount.id,
        type: 'WALLET',
        currency: wallet.ledgerAccount.currency,
      },
    };
  }
  async findById(walletId: string): Promise<WalletWithLedgerAccount | null> {
    const wallet = await this.prisma.wallet.findUnique({
      where: { id: walletId },
      include: {
        ledgerAccount: true,
      },
    });

    if (!wallet?.ledgerAccount) {
      return null;
    }

    return {
      id: wallet.id,
      userId: wallet.userId,
      currency: wallet.currency,
      status: wallet.status,
      ledgerAccount: {
        id: wallet.ledgerAccount.id,
        type: 'WALLET',
        currency: wallet.ledgerAccount.currency,
      },
    };
  }
}
