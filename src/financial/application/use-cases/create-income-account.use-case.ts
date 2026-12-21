import { randomUUID } from 'node:crypto';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';

import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type { IncomeAccountProvider } from '../ports/income-account-provider.port';

import {
  IncomeAccountKycNotApprovedError,
  IncomeAccountPhoneNumberRequiredError,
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

    if (!user.phone) {
      throw new IncomeAccountPhoneNumberRequiredError();
    }

    const currency = 'NGN';

    const existingAccount =
      await this.incomeAccountRepository.findByUserAndCurrency(
        userId,
        currency,
      );

    if (existingAccount) {
      if (existingAccount.status === 'ACTIVE') {
        return existingAccount;
      }

      if (existingAccount.providerReference) {
        await this.incomeAccountProvider.assignDedicatedAccount(
          existingAccount.providerReference,
          currency,
        );
      }

      return existingAccount;
    }

    const account = await this.incomeAccountRepository.create({
      id: randomUUID(),
      userId,
      provider: 'PAYSTACK',
      currency,
    });

    let providerReference: string;

    try {
      const customerResult = await this.incomeAccountProvider.createCustomer({
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
      });

      providerReference = customerResult.providerReference;
    } catch (error) {
      await this.incomeAccountRepository.update(account.id, {
        status: 'FAILED',
      });

      throw error;
    }

    const updatedAccount = await this.incomeAccountRepository.update(
      account.id,
      {
        providerReference,
        status: 'PENDING',
      },
    );

    await this.incomeAccountProvider.assignDedicatedAccount(
      providerReference,
      currency,
    );

    return updatedAccount;
  }
}
