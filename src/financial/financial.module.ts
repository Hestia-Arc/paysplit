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

import { BENEFICIARY_REPOSITORY } from './application/ports/beneficiary-repository.port';
import type { BeneficiaryRepository } from './application/ports/beneficiary-repository.port';
import { CreateBeneficiaryUseCase } from './application/use-cases/create-beneficiary.use-case';
import { PrismaBeneficiaryRepository } from './infrastructure/persistence/prisma-beneficiary.repository';

import { SPLIT_RULE_REPOSITORY } from './application/ports/split-rule-repository.port';
import type { SplitRuleRepository } from './application/ports/split-rule-repository.port';
import { CreateSplitRuleUseCase } from './application/use-cases/create-split-rule.use-case';
import { PrismaSplitRuleRepository } from './infrastructure/persistence/prisma-split-rule.repository';
import { GetActiveSplitRulesUseCase } from './application/use-cases/get-active-split-rules.use-case';

import { SplitCalculator } from './domain/services/split-calculator';
import { CalculateSplitUseCase } from './application/use-cases/calculate-split.use-case';

import { AuthModule } from '../auth/auth.module';

import type { UserRepository } from '../auth/application/ports/user-repository.port';

import { INCOME_ACCOUNT_REPOSITORY } from './application/ports/income-account-repository.port';
import type { IncomeAccountRepository } from './application/ports/income-account-repository.port';

import { INCOME_ACCOUNT_PROVIDER } from './application/ports/income-account-provider.port';
import type { IncomeAccountProvider } from './application/ports/income-account-provider.port';

import { CreateIncomeAccountUseCase } from './application/use-cases/create-income-account.use-case';

import { PrismaIncomeAccountRepository } from './infrastructure/persistence/prisma-income-account.repository';

import { PaystackIncomeAccountAdapter } from './infrastructure/providers/paystack/paystack-income-account.adapter';
import { USER_REPOSITORY } from 'src/auth/application/ports/auth.tokens';
import { IncomeAccountController } from './presentation/controllers/income-account.controller';
import { PaystackWebhookSignatureVerifier } from './infrastructure/providers/paystack/paystack-webhook-signature-verifier';
import { PaystackWebhookController } from './presentation/controllers/paystack-webhook.controller';
import { ProcessIncomeAccountAssignmentUseCase } from './application/use-cases/process-income-account-assignment.use-case';
import { FlutterwaveIncomeAccountAdapter } from './infrastructure/providers/flutterwave/flutterwave-income-account.adapter';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [IncomeAccountController, PaystackWebhookController],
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
    {
      provide: BENEFICIARY_REPOSITORY,
      useClass: PrismaBeneficiaryRepository,
    },
    {
      provide: CreateBeneficiaryUseCase,
      inject: [BENEFICIARY_REPOSITORY],
      useFactory: (repository: BeneficiaryRepository) =>
        new CreateBeneficiaryUseCase(repository),
    },
    {
      provide: SPLIT_RULE_REPOSITORY,
      useClass: PrismaSplitRuleRepository,
    },
    {
      provide: CreateSplitRuleUseCase,
      inject: [SPLIT_RULE_REPOSITORY],
      useFactory: (repository: SplitRuleRepository) =>
        new CreateSplitRuleUseCase(repository),
    },
    {
      provide: GetActiveSplitRulesUseCase,
      inject: [SPLIT_RULE_REPOSITORY],
      useFactory: (repository: SplitRuleRepository) =>
        new GetActiveSplitRulesUseCase(repository),
    },
    SplitCalculator,
    {
      provide: CalculateSplitUseCase,
      inject: [GetActiveSplitRulesUseCase, SplitCalculator],
      useFactory: (
        getActiveSplitRules: GetActiveSplitRulesUseCase,
        calculator: SplitCalculator,
      ) => new CalculateSplitUseCase(getActiveSplitRules, calculator),
    },
    {
      provide: INCOME_ACCOUNT_REPOSITORY,
      useClass: PrismaIncomeAccountRepository,
    },
    PaystackIncomeAccountAdapter,
    FlutterwaveIncomeAccountAdapter,
    {
      provide: INCOME_ACCOUNT_PROVIDER,
      inject: [PaystackIncomeAccountAdapter, FlutterwaveIncomeAccountAdapter],
      useFactory: (
        paystack: PaystackIncomeAccountAdapter,
        flutterwave: FlutterwaveIncomeAccountAdapter,
      ): IncomeAccountProvider => {
        const selectedProvider =
          process.env.INCOME_ACCOUNT_PROVIDER ?? 'PAYSTACK';

        switch (selectedProvider) {
          case 'PAYSTACK':
            return paystack;

          case 'FLUTTERWAVE':
            return flutterwave;

          default:
            throw new Error(
              `Unsupported income account provider: ${selectedProvider}`,
            );
        }
      },
    },
    {
      provide: CreateIncomeAccountUseCase,
      inject: [
        USER_REPOSITORY,
        INCOME_ACCOUNT_REPOSITORY,
        INCOME_ACCOUNT_PROVIDER,
      ],
      useFactory: (
        userRepository: UserRepository,
        incomeAccountRepository: IncomeAccountRepository,
        incomeAccountProvider: IncomeAccountProvider,
      ) =>
        new CreateIncomeAccountUseCase(
          userRepository,
          incomeAccountRepository,
          incomeAccountProvider,
        ),
    },
    PaystackWebhookSignatureVerifier,
    {
      provide: ProcessIncomeAccountAssignmentUseCase,
      inject: [INCOME_ACCOUNT_REPOSITORY],
      useFactory: (repository: IncomeAccountRepository) =>
        new ProcessIncomeAccountAssignmentUseCase(repository),
    },
  ],
  exports: [
    PostLedgerTransactionUseCase,
    GetWalletBalanceUseCase,
    CreateWalletUseCase,
    CreateBeneficiaryUseCase,
    CreateSplitRuleUseCase,
    GetActiveSplitRulesUseCase,
    CalculateSplitUseCase,
    CreateIncomeAccountUseCase,
  ],
})
export class FinancialModule {}
