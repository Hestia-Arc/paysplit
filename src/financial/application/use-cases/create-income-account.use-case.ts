import { randomUUID } from 'node:crypto';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';

import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type { IncomeAccountProvider } from '../ports/income-account-provider.port';

import {
  IncomeAccountKycNotApprovedError,
  IncomeAccountUserNotFoundError,
  UnsupportedIncomeAccountCountryError,
} from '../errors/income-account.errors';

import type { IncomeAccount } from '../../domain/models/income-account';

export class CreateIncomeAccountUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly incomeAccountRepository: IncomeAccountRepository,
    private readonly incomeAccountProvider: IncomeAccountProvider,
  ) {}

  async execute(userId: string): Promise<IncomeAccount> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new IncomeAccountUserNotFoundError();
    }

    if (user.countryCode !== 'NG') {
      throw new UnsupportedIncomeAccountCountryError();
    }

    if (user.kycStatus !== 'APPROVED') {
      throw new IncomeAccountKycNotApprovedError();
    }

    const currency = 'NGN';

    const existingAccount =
      await this.incomeAccountRepository.findByUserAndCurrency(
        userId,
        currency,
      );

    if (existingAccount) {
      return existingAccount;
    }

    const account = await this.incomeAccountRepository.create({
      id: randomUUID(),
      userId,
      provider: 'PAYSTACK',
      currency,
    });

    try {
      const providerResult =
        await this.incomeAccountProvider.createDedicatedAccount({
          userId: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone ?? undefined,
          currency,
        });

      return this.incomeAccountRepository.update(account.id, {
        providerReference: providerResult.providerReference,
        status: 'PENDING',
      });
    } catch (error) {
      await this.incomeAccountRepository.update(account.id, {
        status: 'FAILED',
      });

      throw error;
    }
  }
}
