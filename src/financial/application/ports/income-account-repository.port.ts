import { IncomeAccount } from '../../domain/models/income-account';

export interface CreateIncomeAccountRecord {
  id: string;
  userId: string;
  provider: string;
  currency: string;
  providerRequestReference?: string | null;
}

export interface UpdateIncomeAccountRecord {
  providerReference?: string;
  providerRequestReference?: string | null;
  accountNumber?: string;
  accountName?: string;
  bankName?: string;
  status: IncomeAccount['status'];
}

export interface IncomeAccountRepository {
  findByUserAndCurrency(
    userId: string,
    currency: string,
  ): Promise<IncomeAccount | null>;

  create(input: CreateIncomeAccountRecord): Promise<IncomeAccount>;

  update(id: string, input: UpdateIncomeAccountRecord): Promise<IncomeAccount>;

  findByProviderAndReference(
    provider: string,
    providerReference: string,
  ): Promise<IncomeAccount | null>;

  findByProviderRequestReference(
    provider: string,
    providerRequestReference: string,
  ): Promise<IncomeAccount | null>;
}

export const INCOME_ACCOUNT_REPOSITORY = Symbol('INCOME_ACCOUNT_REPOSITORY');
