export interface CreateBeneficiaryInput {
  userId: string;
  name: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName?: string;
}

export interface CreatedBeneficiary {
  id: string;
  userId: string;
  name: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName: string | null;
  status: string;
}

export interface BeneficiaryRepository {
  create(input: CreateBeneficiaryInput): Promise<CreatedBeneficiary>;
}

export const BENEFICIARY_REPOSITORY = Symbol('BENEFICIARY_REPOSITORY');
