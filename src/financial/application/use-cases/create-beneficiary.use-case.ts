import type {
  BeneficiaryRepository,
  CreateBeneficiaryInput,
  CreatedBeneficiary,
} from '../ports/beneficiary-repository.port';

export class CreateBeneficiaryUseCase {
  constructor(private readonly beneficiaryRepository: BeneficiaryRepository) {}

  async execute(input: CreateBeneficiaryInput): Promise<CreatedBeneficiary> {
    if (!input.userId.trim()) {
      throw new Error('User ID is required');
    }

    const name = input.name.trim();
    const bankName = input.bankName.trim();
    const bankCode = input.bankCode.trim();
    const accountNumber = input.accountNumber.trim();
    const accountName = input.accountName?.trim() || undefined;

    if (!name) throw new Error('Beneficiary name is required');
    if (!bankName) throw new Error('Bank name is required');
    if (!bankCode) throw new Error('Bank code is required');
    if (!accountNumber) throw new Error('Account number is required');

    return this.beneficiaryRepository.create({
      userId: input.userId,
      name,
      bankName,
      bankCode,
      accountNumber,
      accountName,
    });
  }
}
