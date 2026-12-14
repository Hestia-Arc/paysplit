import { KycStatus } from '../enums/kyc-status.enum';

export class KycVerification {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly provider: string,
    public readonly providerReference: string | null,
    private currentStatus: KycStatus,
    public readonly submittedAt: Date,
    private currentReviewedAt: Date | null,
  ) {
    if (!id.trim()) {
      throw new Error('Verification ID is required');
    }

    if (!userId.trim()) {
      throw new Error('User ID is required');
    }

    if (!provider.trim()) {
      throw new Error('Verification provider is required');
    }
  }

  get status(): KycStatus {
    return this.currentStatus;
  }

  get reviewedAt(): Date | null {
    return this.currentReviewedAt;
  }

  markInReview(): void {
    if (this.currentStatus !== KycStatus.PENDING) {
      throw new Error('Only pending verifications can enter review');
    }

    this.currentStatus = KycStatus.IN_REVIEW;
  }

  approve(reviewedAt: Date = new Date()): void {
    this.ensureCanBeReviewed();
    this.currentStatus = KycStatus.APPROVED;
    this.currentReviewedAt = reviewedAt;
  }

  reject(reviewedAt: Date = new Date()): void {
    this.ensureCanBeReviewed();
    this.currentStatus = KycStatus.REJECTED;
    this.currentReviewedAt = reviewedAt;
  }

  private ensureCanBeReviewed(): void {
    if (
      this.currentStatus !== KycStatus.PENDING &&
      this.currentStatus !== KycStatus.IN_REVIEW
    ) {
      throw new Error('Verification cannot transition from its current status');
    }
  }
}
