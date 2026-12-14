import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module';

import { LEDGER_REPOSITORY } from './application/ports/ledger-repository.port';

import type { LedgerRepository } from './application/ports/ledger-repository.port';

import { PostLedgerTransactionUseCase } from './application/use-cases/post-ledger-transaction.use-case';

import { PrismaLedgerRepository } from './infrastructure/persistence/prisma-ledger.repository';
import { GetWalletBalanceUseCase } from './application/use-cases/get-wallet-balance.use-case';
import { WALLET_REPOSITORY } from './application/ports/wallet-repository.port';

import type { WalletRepository } from './application/ports/wallet-repository.port';

import { CreateWalletUseCase } from './application/use-cases/create-wallet.use-case';

import { PrismaWalletRepository } from './infrastructure/persistence/prisma-wallet.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: LEDGER_REPOSITORY,
      useClass: PrismaLedgerRepository,
    },
    {
      provide: PostLedgerTransactionUseCase,
      inject: [LEDGER_REPOSITORY],
      useFactory: (repository: LedgerRepository) =>
        new PostLedgerTransactionUseCase(repository),
    },
    {
      provide: GetWalletBalanceUseCase,
      inject: [LEDGER_REPOSITORY],
      useFactory: (repository: LedgerRepository) =>
        new GetWalletBalanceUseCase(repository),
    },
    {
      provide: WALLET_REPOSITORY,
      useClass: PrismaWalletRepository,
    },
    {
      provide: CreateWalletUseCase,
      inject: [WALLET_REPOSITORY],
      useFactory: (repository: WalletRepository) =>
        new CreateWalletUseCase(repository),
    },
  ],
  exports: [
    PostLedgerTransactionUseCase,
    GetWalletBalanceUseCase,
    CreateWalletUseCase,
  ],
})
export class FinancialModule {}
