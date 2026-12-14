import { Inject, Injectable } from '@nestjs/common';
import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';
import { KycVerification } from '../../domain/entities/kyc-verification.entity';
import { KycStatus } from '../../domain/enums/kyc-status.enum';
import type {
  KycVerificationRepository,
  RecordKycWebhookInput,
  RecordKycWebhookResult,
} from '../../application/ports/kyc-verification-repository.port';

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

      if (latest?.id === verification.id) {
        await tx.user.update({
          where: { id: verification.userId },
          data: { kycStatus: this.toPrismaStatus(verification.status) },
        });
      }
    });
  }

  async recordWebhookEvent(
    input: RecordKycWebhookInput,
  ): Promise<RecordKycWebhookResult> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const record = await tx.kycVerification.findUnique({
          where: {
            provider_providerReference: {
              provider: input.provider,
              providerReference: input.providerReference,
            },
          },
        });

        if (!record) {
          return 'not_found';
        }

        const existingEvent = await tx.kycWebhookEvent.findUnique({
          where: {
            provider_eventId: {
              provider: input.provider,
              eventId: input.eventId,
            },
          },
        });

        if (existingEvent) {
          return 'duplicate';
        }

        const verification = this.toDomain(record);

        this.applyWebhookStatus(verification, input);

        await tx.kycWebhookEvent.create({
          data: {
            provider: input.provider,
            eventId: input.eventId,
            providerReference: input.providerReference,
            verificationId: verification.id,
          },
        });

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

        if (latest?.id === verification.id) {
          await tx.user.update({
            where: { id: verification.userId },
            data: {
              kycStatus: this.toPrismaStatus(verification.status),
            },
          });
        }

        return 'processed';
      });
    } catch (error) {
      if (this.isWebhookDuplicateError(error)) {
        return 'duplicate';
      }

      throw error;
    }
  }

  private applyWebhookStatus(
    verification: KycVerification,
    input: RecordKycWebhookInput,
  ): void {
    const currentStatus = verification.status;

    // A delayed pending event must never move a verification backwards.
    if (input.status === KycStatus.PENDING) {
      return;
    }

    if (input.status === KycStatus.IN_REVIEW) {
      if (currentStatus === KycStatus.PENDING) {
        verification.markInReview();
      }

      return;
    }

    // A repeated event with the same final status is harmless.
    if (currentStatus === input.status) {
      return;
    }

    // Never allow a conflicting final result to overwrite an existing one.
    if (
      currentStatus === KycStatus.APPROVED ||
      currentStatus === KycStatus.REJECTED
    ) {
      throw new Error(
        'Conflicting final KYC status received for an already reviewed verification.',
      );
    }

    if (input.status === KycStatus.APPROVED) {
      verification.approve(input.reviewedAt);
    } else if (input.status === KycStatus.REJECTED) {
      verification.reject(input.reviewedAt);
    }
  }

  private isWebhookDuplicateError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) {
      return false;
    }

    const candidate = error as {
      code?: unknown;
      meta?: { target?: unknown };
    };

    if (candidate.code !== 'P2002') {
      return false;
    }

    const target = candidate.meta?.target;

    if (Array.isArray(target)) {
      return target.includes('provider') && target.includes('eventId');
    }

    if (typeof target === 'string') {
      return target.includes('provider') && target.includes('eventId');
    }

    return false;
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
