import { Inject, Injectable } from '@nestjs/common';
import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';
import { KycVerification } from '../../domain/entities/kyc-verification.entity';
import { KycStatus } from '../../domain/enums/kyc-status.enum';
import { KycVerificationRepository } from '../../application/ports/kyc-verification-repository.port';

@Injectable()
export class PrismaKycVerificationRepository implements KycVerificationRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async create(verification: KycVerification): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.kycVerification.create({
        data: {
          id: verification.id,
          userId: verification.userId,
          provider: verification.provider,
          providerReference: verification.providerReference,
          status: this.toPrismaStatus(verification.status),
          submittedAt: verification.submittedAt,
          reviewedAt: verification.reviewedAt,
        },
      });

      await tx.user.update({
        where: { id: verification.userId },
        data: { kycStatus: this.toPrismaStatus(verification.status) },
      });
    });
  }

  async findById(id: string): Promise<KycVerification | null> {
    const record = await this.prisma.kycVerification.findUnique({
      where: { id },
    });

    return record ? this.toDomain(record) : null;
  }

  async findLatestByUserId(userId: string): Promise<KycVerification | null> {
    const record = await this.prisma.kycVerification.findFirst({
      where: { userId },
      orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
    });

    return record ? this.toDomain(record) : null;
  }

  async findByProviderReference(
    provider: string,
    providerReference: string,
  ): Promise<KycVerification | null> {
    const record = await this.prisma.kycVerification.findUnique({
      where: {
        provider_providerReference: {
          provider,
          providerReference,
        },
      },
    });

    return record ? this.toDomain(record) : null;
  }

  async save(verification: KycVerification): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.kycVerification.update({
        where: { id: verification.id },
        data: {
          status: this.toPrismaStatus(verification.status),
          reviewedAt: verification.reviewedAt,
        },
      });

      const latest = await tx.kycVerification.findFirst({
        where: { userId: verification.userId },
        orderBy: [{ submittedAt: 'desc' }, { createdAt: 'desc' }],
        select: { id: true },
      });

      // A delayed update from an older attempt must not overwrite
      // the user's current KYC summary.
      if (latest?.id === verification.id) {
        await tx.user.update({
          where: { id: verification.userId },
          data: { kycStatus: this.toPrismaStatus(verification.status) },
        });
      }
    });
  }

  private toDomain(record: {
    id: string;
    userId: string;
    provider: string;
    providerReference: string | null;
    status: string;
    submittedAt: Date;
    reviewedAt: Date | null;
  }): KycVerification {
    return new KycVerification(
      record.id,
      record.userId,
      record.provider,
      record.providerReference,
      this.toDomainStatus(record.status),
      record.submittedAt,
      record.reviewedAt,
    );
  }

  private toDomainStatus(status: string): KycStatus {
    switch (status) {
      case 'PENDING':
        return KycStatus.PENDING;
      case 'IN_REVIEW':
        return KycStatus.IN_REVIEW;
      case 'APPROVED':
        return KycStatus.APPROVED;
      case 'REJECTED':
        return KycStatus.REJECTED;
      default:
        throw new Error(`Unknown persisted KYC status: ${status}`);
    }
  }

  private toPrismaStatus(
    status: KycStatus,
  ): 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' {
    switch (status) {
      case KycStatus.PENDING:
        return 'PENDING';
      case KycStatus.IN_REVIEW:
        return 'IN_REVIEW';
      case KycStatus.APPROVED:
        return 'APPROVED';
      case KycStatus.REJECTED:
        return 'REJECTED';
    }
  }
}
