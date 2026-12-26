import { Injectable, Inject } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import type {
  BeneficiaryRepository,
  CreateBeneficiaryInput,
  CreatedBeneficiary,
} from '../../application/ports/beneficiary-repository.port';

@Injectable()
export class PrismaBeneficiaryRepository implements BeneficiaryRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async create(input: CreateBeneficiaryInput): Promise<CreatedBeneficiary> {
    const beneficiary = await this.prisma.beneficiary.create({
      data: input,
    });

    return {
      id: beneficiary.id,
      userId: beneficiary.userId,
      name: beneficiary.name,
      bankName: beneficiary.bankName,
      bankCode: beneficiary.bankCode,
      accountNumber: beneficiary.accountNumber,
      accountName: beneficiary.accountName,
      status: beneficiary.status,
    };
  }

  async findById(beneficiaryId: string): Promise<CreatedBeneficiary | null> {
    const beneficiary = await this.prisma.beneficiary.findUnique({
      where: { id: beneficiaryId },
    });

    if (!beneficiary) {
      return null;
    }

    return {
      id: beneficiary.id,
      userId: beneficiary.userId,
      name: beneficiary.name,
      bankName: beneficiary.bankName,
      bankCode: beneficiary.bankCode,
      accountNumber: beneficiary.accountNumber,
      accountName: beneficiary.accountName,
      status: beneficiary.status,
    };
  }
}
