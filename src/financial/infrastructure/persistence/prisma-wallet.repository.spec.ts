import { PrismaService } from '../../../database/prisma.service';
import { PrismaWalletRepository } from './prisma-wallet.repository';

type WalletCreateArgs = {
  data: {
    userId: string;
    name: string;
    currency: string;
    ledgerAccount: {
      create: {
        code: string;
        name: string;
        type: 'WALLET';
        currency: string;
      };
    };
  };
  include: {
    ledgerAccount: true;
  };
};

describe('PrismaWalletRepository', () => {
  const transactionMock = {
    wallet: {
      create: jest.fn<Promise<typeof walletRecord>, [WalletCreateArgs]>(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
  };

  let repository: PrismaWalletRepository;

  const walletRecord = {
    id: 'wallet-123',
    userId: 'user-123',
    name: 'Main Wallet',
    currency: 'NGN',
    status: 'ACTIVE',
    ledgerAccount: {
      id: 'ledger-account-123',
      code: 'WALLET-test-code',
      name: 'Main Wallet',
      type: 'WALLET',
      currency: 'NGN',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof transactionMock) => Promise<unknown>) =>
        callback(transactionMock),
    );

    repository = new PrismaWalletRepository(
      prismaMock as unknown as PrismaService,
    );
  });

  describe('createWithLedgerAccount', () => {
    it('creates a wallet and its ledger account within one transaction', async () => {
      transactionMock.wallet.create.mockResolvedValue(walletRecord);

      const result = await repository.createWithLedgerAccount({
        userId: 'user-123',
        name: 'Main Wallet',
        currency: 'NGN',
      });

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

      expect(transactionMock.wallet.create).toHaveBeenCalledTimes(1);

      const createCall = transactionMock.wallet.create.mock.calls[0][0];

      expect(createCall).toMatchObject({
        data: {
          userId: 'user-123',
          name: 'Main Wallet',
          currency: 'NGN',
          ledgerAccount: {
            create: {
              name: 'Main Wallet',
              type: 'WALLET',
              currency: 'NGN',
            },
          },
        },
        include: {
          ledgerAccount: true,
        },
      });

      expect(createCall.data.ledgerAccount.create.code).toMatch(/^WALLET-/);

      expect(result).toEqual({
        id: 'wallet-123',
        userId: 'user-123',
        name: 'Main Wallet',
        currency: 'NGN',
        status: 'ACTIVE',
        ledgerAccount: {
          id: 'ledger-account-123',
          code: 'WALLET-test-code',
          name: 'Main Wallet',
          type: 'WALLET',
          currency: 'NGN',
        },
      });
    });

    it('propagates an error when wallet creation fails', async () => {
      transactionMock.wallet.create.mockRejectedValue(
        new Error('Wallet creation failed'),
      );

      await expect(
        repository.createWithLedgerAccount({
          userId: 'user-123',
          name: 'Main Wallet',
          currency: 'NGN',
        }),
      ).rejects.toThrow('Wallet creation failed');

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(transactionMock.wallet.create).toHaveBeenCalledTimes(1);
    });

    it('throws when the created wallet has no ledger account', async () => {
      transactionMock.wallet.create.mockResolvedValue({
        ...walletRecord,
        ledgerAccount: null,
      });

      await expect(
        repository.createWithLedgerAccount({
          userId: 'user-123',
          name: 'Main Wallet',
          currency: 'NGN',
        }),
      ).rejects.toThrow('Wallet ledger account creation failed');

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    });
  });
});
