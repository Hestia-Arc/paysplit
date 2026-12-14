import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module';

import { LEDGER_REPOSITORY } from './application/ports/ledger-repository.port';

import type { LedgerRepository } from './application/ports/ledger-repository.port';

import { PostLedgerTransactionUseCase } from './application/use-cases/post-ledger-transaction.use-case';

import { PrismaLedgerRepository } from './infrastructure/persistence/prisma-ledger.repository';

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
  ],
  exports: [PostLedgerTransactionUseCase],
})
export class FinancialModule {}
