export type IncomeAccountStatus = 'PENDING' | 'ACTIVE' | 'FAILED';

export interface IncomeAccount {
  id: string;
  userId: string;
  provider: string;
  providerReference: string | null;
  providerRequestReference: string | null;
  accountNumber: string | null;
  accountName: string | null;
  bankName: string | null;
  currency: string;
  status: IncomeAccountStatus;
}
