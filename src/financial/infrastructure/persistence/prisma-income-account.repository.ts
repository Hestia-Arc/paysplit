import { Inject, Injectable } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import type {
  IncomeAccount,
  IncomeAccountStatus,
} from '../../domain/models/income-account';

import type {
  CreateIncomeAccountRecord,
  IncomeAccountRepository,
  UpdateIncomeAccountRecord,
} from '../../application/ports/income-account-repository.port';

@Injectable()
export class PrismaIncomeAccountRepository implements IncomeAccountRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async findByUserAndCurrency(
    userId: string,
    currency: string,
  ): Promise<IncomeAccount | null> {
    const account = await this.prisma.incomeAccount.findUnique({
      where: {
        userId_currency: {
          userId,
          currency,
        },
      },
    });

    return account ? this.toDomain(account) : null;
  }

  async create(input: CreateIncomeAccountRecord): Promise<IncomeAccount> {
    const account = await this.prisma.incomeAccount.create({
      data: {
        id: input.id,
        userId: input.userId,
        provider: input.provider,
        currency: input.currency,
        providerRequestReference: input.providerRequestReference ?? null,
      },
    });

    return this.toDomain(account);
  }

  async update(
    id: string,
    input: UpdateIncomeAccountRecord,
  ): Promise<IncomeAccount> {
    const account = await this.prisma.incomeAccount.update({
      where: { id },
      data: {
        providerReference: input.providerReference,
        providerRequestReference: input.providerRequestReference,
        accountNumber: input.accountNumber,
        accountName: input.accountName,
        bankName: input.bankName,
        status: input.status,
      },
    });

    return this.toDomain(account);
  }

  async findByProviderAndReference(
    provider: string,
    providerReference: string,
  ): Promise<IncomeAccount | null> {
    const record = await this.prisma.incomeAccount.findFirst({
      where: {
        provider,
        providerReference,
      },
    });

    return record ? this.toDomain(record) : null;
  }

  async findByProviderRequestReference(
    provider: string,
    providerRequestReference: string,
  ): Promise<IncomeAccount | null> {
    const account = await this.prisma.incomeAccount.findFirst({
      where: {
        provider,
        providerRequestReference,
      },
    });

    return account ? this.toDomain(account) : null;
  }

  private toDomain(account: {
    id: string;
    userId: string;
    provider: string;
    providerReference: string | null;
    providerRequestReference: string | null;
    accountNumber: string | null;
    accountName: string | null;
    bankName: string | null;
    currency: string;
    status: string;
  }): IncomeAccount {
    return {
      id: account.id,
      userId: account.userId,
      provider: account.provider,
      providerReference: account.providerReference,
      providerRequestReference: account.providerRequestReference,
      accountNumber: account.accountNumber,
      accountName: account.accountName,
      bankName: account.bankName,
      currency: account.currency,
      status: account.status as IncomeAccountStatus,
    };
  }
}
