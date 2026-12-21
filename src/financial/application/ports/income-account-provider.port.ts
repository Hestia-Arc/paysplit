export interface CreateIncomeAccountInput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  currency: string;
  providerRequestReference?: string;
  bvn?: string;
  nin?: string;
}

export interface IncomeAccountProvisioningResult {
  providerReference: string;
  accountNumber: string | null;
  accountName: string | null;
  bankName: string | null;
  status: 'PENDING' | 'ACTIVE';
}

export interface IncomeAccountProvider {
  readonly providerName: string;

  createIncomeAccount(
    input: CreateIncomeAccountInput,
    onProgress: (providerReference: string) => Promise<void>,
  ): Promise<IncomeAccountProvisioningResult>;

  retryIncomeAccount(
    input: CreateIncomeAccountInput,
    providerReference: string | null,
    onProgress: (providerReference: string) => Promise<void>,
  ): Promise<IncomeAccountProvisioningResult>;
}

export const INCOME_ACCOUNT_PROVIDER = Symbol('INCOME_ACCOUNT_PROVIDER');
