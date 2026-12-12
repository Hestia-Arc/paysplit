import { PrismaService } from '../../../database/prisma.service';
import { KycVerification } from '../../domain/entities/kyc-verification.entity';
import { KycStatus } from '../../domain/enums/kyc-status.enum';
import { PrismaKycVerificationRepository } from './prisma-kyc-verification.repository';

describe('PrismaKycVerificationRepository', () => {
  const transactionMock = {
    kycVerification: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
    },
    user: {
      update: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
    kycVerification: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  let repository: PrismaKycVerificationRepository;

  const createVerification = () =>
    new KycVerification(
      'verification-1',
      'user-1',
      'dojah',
      'dojah-ref-1',
      KycStatus.PENDING,
      new Date('2026-12-12T00:00:00.000Z'),
      null,
    );

  beforeEach(() => {
    jest.clearAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof transactionMock) => Promise<void>) =>
        callback(transactionMock),
    );

    repository = new PrismaKycVerificationRepository(
      prismaMock as unknown as PrismaService,
    );
  });

  describe('create', () => {
    it('creates a verification and updates the user status in one transaction', async () => {
      await repository.create(createVerification());

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

      expect(transactionMock.kycVerification.create).toHaveBeenCalledWith({
        data: {
          id: 'verification-1',
          userId: 'user-1',
          provider: 'dojah',
          providerReference: 'dojah-ref-1',
          status: 'PENDING',
          submittedAt: new Date('2026-12-12T00:00:00.000Z'),
          reviewedAt: null,
        },
      });

      expect(transactionMock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { kycStatus: 'PENDING' },
      });
    });
  });

  describe('findById', () => {
    it('converts a database record into a domain entity', async () => {
      prismaMock.kycVerification.findUnique.mockResolvedValue({
        id: 'verification-1',
        userId: 'user-1',
        provider: 'dojah',
        providerReference: 'dojah-ref-1',
        status: 'APPROVED',
        submittedAt: new Date('2026-12-12T00:00:00.000Z'),
        reviewedAt: new Date('2026-12-12T01:00:00.000Z'),
      });

      const result = await repository.findById('verification-1');

      expect(result).toBeInstanceOf(KycVerification);
      expect(result?.status).toBe(KycStatus.APPROVED);
      expect(result?.userId).toBe('user-1');
    });

    it('returns null when the verification does not exist', async () => {
      prismaMock.kycVerification.findUnique.mockResolvedValue(null);

      const result = await repository.findById('missing-id');

      expect(result).toBeNull();
    });
  });

  describe('save', () => {
    it('does not overwrite the user status when saving an older verification', async () => {
      const verification = createVerification();
      verification.approve();

      transactionMock.kycVerification.findFirst.mockResolvedValue({
        id: 'newer-verification',
      });

      await repository.save(verification);

      expect(transactionMock.kycVerification.update).toHaveBeenCalledWith({
        where: { id: 'verification-1' },
        data: {
          status: 'APPROVED',
          reviewedAt: verification.reviewedAt,
        },
      });

      expect(transactionMock.user.update).not.toHaveBeenCalled();
    });

    it('updates the user status when saving the latest verification', async () => {
      const verification = createVerification();
      verification.approve();

      transactionMock.kycVerification.findFirst.mockResolvedValue({
        id: 'verification-1',
      });

      await repository.save(verification);

      expect(transactionMock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { kycStatus: 'APPROVED' },
      });
    });
  });
});
