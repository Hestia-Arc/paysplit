export interface CreatePaystackCustomerInput {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
}

export interface CreatePaystackCustomerResult {
  providerReference: string;
}

export interface IncomeAccountProvider {
  createCustomer(
    input: CreatePaystackCustomerInput,
  ): Promise<CreatePaystackCustomerResult>;

  assignDedicatedAccount(
    providerReference: string,
    currency: string,
  ): Promise<void>;
}

export const INCOME_ACCOUNT_PROVIDER = Symbol('INCOME_ACCOUNT_PROVIDER');
