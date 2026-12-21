import { randomUUID } from 'node:crypto';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';
import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type {
  CreateIncomeAccountInput,
  IncomeAccountProvider,
} from '../ports/income-account-provider.port';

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

  async execute(
    userId: string,
    identity: { bvn?: string; nin?: string } = {},
  ): Promise<IncomeAccount> {
    const user = await this.userRepository.findById(userId);

    if (!user) throw new IncomeAccountUserNotFoundError();
    if (user.countryCode !== 'NG')
      throw new UnsupportedIncomeAccountCountryError();
    if (user.kycStatus !== 'APPROVED')
      throw new IncomeAccountKycNotApprovedError();
    if (!user.phone) throw new IncomeAccountPhoneNumberRequiredError();

    const currency = 'NGN';
    const providerName = this.incomeAccountProvider.providerName;

    const existingAccount =
      await this.incomeAccountRepository.findByUserAndCurrency(
        userId,
        currency,
      );

    if (existingAccount?.status === 'ACTIVE') {
      return existingAccount;
    }

    if (existingAccount && existingAccount.provider !== providerName) {
      throw new Error(
        `This income account belongs to ${existingAccount.provider}. It cannot be retried through ${providerName}.`,
      );
    }

    this.validateIdentity(identity, providerName);

    const providerRequestReference =
      providerName === 'FLUTTERWAVE'
        ? (existingAccount?.providerRequestReference ?? randomUUID())
        : undefined;

    const input: CreateIncomeAccountInput = {
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      providerRequestReference,
      currency,
      ...identity,
    };

    const account =
      existingAccount ??
      (await this.incomeAccountRepository.create({
        id: randomUUID(),
        userId,
        provider: providerName,
        providerRequestReference: providerRequestReference ?? null,
        currency,
      }));

    if (
      existingAccount &&
      providerName === 'FLUTTERWAVE' &&
      !existingAccount.providerRequestReference
    ) {
      await this.incomeAccountRepository.update(account.id, {
        providerRequestReference: providerRequestReference!,
        status: account.status,
      });
    }

    const onProgress = async (providerReference: string) => {
      await this.incomeAccountRepository.update(account.id, {
        providerReference,
        status: 'PENDING',
      });
    };

    try {
      const result = existingAccount
        ? await this.incomeAccountProvider.retryIncomeAccount(
            input,
            existingAccount.providerReference,
            onProgress,
          )
        : await this.incomeAccountProvider.createIncomeAccount(
            input,
            onProgress,
          );

      return this.incomeAccountRepository.update(account.id, {
        providerReference: result.providerReference,
        ...(result.accountNumber
          ? { accountNumber: result.accountNumber }
          : {}),
        ...(result.accountName ? { accountName: result.accountName } : {}),
        ...(result.bankName ? { bankName: result.bankName } : {}),
        status: result.status,
      });
    } catch (error) {
      await this.incomeAccountRepository.update(account.id, {
        status: 'FAILED',
      });

      throw error;
    }
  }

  private validateIdentity(
    identity: { bvn?: string; nin?: string },
    providerName: string,
  ): void {
    const hasBvn = Boolean(identity.bvn);
    const hasNin = Boolean(identity.nin);

    if (providerName === 'FLUTTERWAVE' && hasBvn === hasNin) {
      throw new Error('Provide exactly one of BVN or NIN for Flutterwave.');
    }

    if (providerName === 'PAYSTACK' && (hasBvn || hasNin)) {
      throw new Error('BVN and NIN must not be supplied for Paystack.');
    }
  }
}
