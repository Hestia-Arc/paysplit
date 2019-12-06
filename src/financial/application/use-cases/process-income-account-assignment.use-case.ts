import type { IncomeAccount } from '../../domain/models/income-account';
import type { IncomeAccountRepository } from '../ports/income-account-repository.port';

export type IncomeAccountAssignmentResult =
  | {
      provider: string;
      providerReference: string;
      status: 'ACTIVE';
      accountNumber: string;
      accountName: string;
      bankName: string;
    }
  | {
      provider: string;
      providerReference: string;
      status: 'FAILED';
    };

export class ProcessIncomeAccountAssignmentUseCase {
  constructor(
    private readonly incomeAccountRepository: IncomeAccountRepository,
  ) {}

  async execute(input: IncomeAccountAssignmentResult): Promise<IncomeAccount> {
    const account =
      await this.incomeAccountRepository.findByProviderAndReference(
        input.provider,
        input.providerReference,
      );

    if (!account) {
      throw new Error('Income account not found for provider reference');
    }

    // Never downgrade an already active account.
    if (account.status === 'ACTIVE' && input.status === 'FAILED') {
      return account;
    }

    if (input.status === 'FAILED') {
      return this.incomeAccountRepository.update(account.id, {
        status: 'FAILED',
      });
    }

    return this.incomeAccountRepository.update(account.id, {
      status: 'ACTIVE',
      accountNumber: input.accountNumber,
      accountName: input.accountName,
      bankName: input.bankName,
    });
  }
}
