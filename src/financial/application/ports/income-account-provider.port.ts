export interface CreateDedicatedIncomeAccountInput {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  currency: string;
}

export interface CreateDedicatedIncomeAccountResult {
  providerReference: string;
}

export interface IncomeAccountProvider {
  createDedicatedAccount(
    input: CreateDedicatedIncomeAccountInput,
  ): Promise<CreateDedicatedIncomeAccountResult>;
}

export const INCOME_ACCOUNT_PROVIDER = Symbol('INCOME_ACCOUNT_PROVIDER');
