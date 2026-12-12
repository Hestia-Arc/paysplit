import { PrismaUserRepository } from './prisma-user.repository';
import { PrismaService } from '../../../database/prisma.service';

describe('PrismaUserRepository', () => {
  let repository: PrismaUserRepository;
  let prisma: {
    $transaction: jest.Mock;
    user: {
      findUnique: jest.Mock;
    };
    userIdentity: {
      findUnique: jest.Mock;
    };
  };

  const user = {
    id: 'user-123',
    email: 'test@example.com',
    firstName: 'John',
    lastName: 'Doe',
    phone: null,
    countryCode: 'NG',
  };

  const identity = {
    id: 'identity-123',
    userId: 'user-123',
    provider: 'firebase',
    providerSubject: 'external-user-123',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      user: {
        findUnique: jest.fn(),
      },
      userIdentity: {
        findUnique: jest.fn(),
      },
    };

    repository = new PrismaUserRepository(prisma as unknown as PrismaService);
  });

  describe('createWithIdentity', () => {
    it('should create a user and identity within one transaction', async () => {
      const tx = {
        user: {
          create: jest.fn().mockResolvedValue(user),
        },
        userIdentity: {
          create: jest.fn().mockResolvedValue(identity),
        },
      };

      prisma.$transaction.mockImplementation(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );

      const result = await repository.createWithIdentity({
        user: {
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
        },
        identity: {
          provider: 'firebase',
          providerSubject: 'external-user-123',
        },
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(tx.user.create).toHaveBeenCalledTimes(1);
      expect(tx.userIdentity.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-123',
          provider: 'firebase',
          providerSubject: 'external-user-123',
        },
      });

      expect(result.user).toEqual(user);
      expect(result.identity.providerSubject).toBe('external-user-123');
    });

    it('should propagate an error when identity creation fails', async () => {
      const tx = {
        user: {
          create: jest.fn().mockResolvedValue(user),
        },
        userIdentity: {
          create: jest
            .fn()
            .mockRejectedValue(new Error('Identity creation failed')),
        },
      };

      prisma.$transaction.mockImplementation(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );

      await expect(
        repository.createWithIdentity({
          user: {
            email: 'test@example.com',
            firstName: 'John',
            lastName: 'Doe',
          },
          identity: {
            provider: 'firebase',
            providerSubject: 'external-user-123',
          },
        }),
      ).rejects.toThrow('Identity creation failed');

      expect(tx.user.create).toHaveBeenCalledTimes(1);
      expect(tx.userIdentity.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('findByEmail', () => {
    it('should return a user when found', async () => {
      prisma.user.findUnique.mockResolvedValue(user);

      await expect(repository.findByEmail('test@example.com')).resolves.toEqual(
        user,
      );
    });

    it('should return null when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        repository.findByEmail('missing@example.com'),
      ).resolves.toBeNull();
    });
  });

  describe('findIdentity', () => {
    it('should return the matching identity', async () => {
      prisma.userIdentity.findUnique.mockResolvedValue(identity);

      const result = await repository.findIdentity(
        'firebase',
        'external-user-123',
      );

      expect(result?.provider).toBe('firebase');
      expect(result?.providerSubject).toBe('external-user-123');
    });

    it('should return null when the identity does not exist', async () => {
      prisma.userIdentity.findUnique.mockResolvedValue(null);

      await expect(
        repository.findIdentity('firebase', 'missing-user'),
      ).resolves.toBeNull();
    });
  });
});
