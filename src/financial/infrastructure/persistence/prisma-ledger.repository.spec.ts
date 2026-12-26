import { PrismaService } from '../../../database/prisma.service';
import { PrismaLedgerRepository } from './prisma-ledger.repository';

type LedgerAccountRecord = {
  id: string;
  currency: string;
  type: string;
};

type LedgerTransactionCreateArgs = {
  data: {
    reference: string;
    description: string | null;
    currency: string;
    entries: {
      create: Array<{
        accountId: string;
        direction: 'DEBIT' | 'CREDIT';
        amountMinor: bigint;
      }>;
    };
  };
};

describe('PrismaLedgerRepository', () => {
  const sourceAccount: LedgerAccountRecord = {
    id: 'source-wallet',
    currency: 'NGN',
    type: 'WALLET',
  };

  const destinationAccount: LedgerAccountRecord = {
    id: 'destination-wallet',
    currency: 'NGN',
    type: 'WALLET',
  };

  const transactionMock = {
    $queryRaw: jest.fn<Promise<LedgerAccountRecord[]>, [unknown]>(),
    ledgerAccount: {
      findUnique: jest.fn<Promise<LedgerAccountRecord | null>, [unknown]>(),
    },
    ledgerEntry: {
      groupBy: jest.fn<
        Promise<
          Array<{
            direction: 'DEBIT' | 'CREDIT';
            _sum: { amountMinor: bigint | null };
          }>
        >,
        [unknown]
      >(),
    },
    ledgerTransaction: {
      create: jest.fn<Promise<unknown>, [LedgerTransactionCreateArgs]>(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
  };

  let repository: PrismaLedgerRepository;

  const transferInput = {
    reference: 'TRANSFER-123',
    description: 'Wallet transfer',
    sourceAccountId: 'source-wallet',
    destinationAccountId: 'destination-wallet',
    amount: {
      amountMinor: 500000n,
      currency: 'NGN',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof transactionMock) => Promise<unknown>) =>
        callback(transactionMock),
    );

    transactionMock.$queryRaw.mockResolvedValue([sourceAccount]);

    transactionMock.ledgerAccount.findUnique.mockResolvedValue(
      destinationAccount,
    );

    transactionMock.ledgerEntry.groupBy.mockResolvedValue([
      {
        direction: 'CREDIT',
        _sum: { amountMinor: 1000000n },
      },
      {
        direction: 'DEBIT',
        _sum: { amountMinor: 200000n },
      },
    ]);

    transactionMock.ledgerTransaction.create.mockResolvedValue({});

    repository = new PrismaLedgerRepository(
      prismaMock as unknown as PrismaService,
    );
  });

  it('transfers funds between wallets successfully', async () => {
    await repository.transferBetweenWallets(transferInput);

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(transactionMock.$queryRaw).toHaveBeenCalledTimes(1);

    expect(transactionMock.ledgerAccount.findUnique).toHaveBeenCalledTimes(1);
    expect(transactionMock.ledgerEntry.groupBy).toHaveBeenCalledTimes(1);

    expect(transactionMock.ledgerTransaction.create).toHaveBeenCalledTimes(1);

    const createCall =
      transactionMock.ledgerTransaction.create.mock.calls[0][0];

    expect(createCall.data).toMatchObject({
      reference: 'TRANSFER-123',
      description: 'Wallet transfer',
      currency: 'NGN',
    });

    expect(createCall.data.entries.create).toEqual([
      {
        accountId: 'source-wallet',
        direction: 'DEBIT',
        amountMinor: 500000n,
      },
      {
        accountId: 'destination-wallet',
        direction: 'CREDIT',
        amountMinor: 500000n,
      },
    ]);
  });

  it('rejects transfers when the source and destination are identical', async () => {
    await expect(
      repository.transferBetweenWallets({
        ...transferInput,
        destinationAccountId: 'source-wallet',
      }),
    ).rejects.toThrow('Source and destination accounts must be different');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects zero or negative transfer amounts', async () => {
    await expect(
      repository.transferBetweenWallets({
        ...transferInput,
        amount: {
          amountMinor: 0n,
          currency: 'NGN',
        },
      }),
    ).rejects.toThrow('Transfer amount must be positive');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects a missing source account', async () => {
    transactionMock.$queryRaw.mockResolvedValue([]);

    await expect(
      repository.transferBetweenWallets(transferInput),
    ).rejects.toThrow('Source ledger account does not exist');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects a missing destination account', async () => {
    transactionMock.ledgerAccount.findUnique.mockResolvedValue(null);

    await expect(
      repository.transferBetweenWallets(transferInput),
    ).rejects.toThrow('Destination ledger account does not exist');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects non-wallet accounts', async () => {
    transactionMock.ledgerAccount.findUnique.mockResolvedValue({
      ...destinationAccount,
      type: 'EXTERNAL_CLEARING',
    });

    await expect(
      repository.transferBetweenWallets(transferInput),
    ).rejects.toThrow('Both accounts must be wallet accounts');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects currency mismatches', async () => {
    transactionMock.ledgerAccount.findUnique.mockResolvedValue({
      ...destinationAccount,
      currency: 'USD',
    });

    await expect(
      repository.transferBetweenWallets(transferInput),
    ).rejects.toThrow('Transfer currency mismatch');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects insufficient wallet balances', async () => {
    transactionMock.ledgerEntry.groupBy.mockResolvedValue([
      {
        direction: 'CREDIT',
        _sum: { amountMinor: 500000n },
      },
      {
        direction: 'DEBIT',
        _sum: { amountMinor: 200000n },
      },
    ]);

    await expect(
      repository.transferBetweenWallets(transferInput),
    ).rejects.toThrow('Insufficient wallet balance');

    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('does not complete a transfer when ledger creation fails', async () => {
    transactionMock.ledgerTransaction.create.mockRejectedValue(
      new Error('Ledger creation failed'),
    );

    await expect(
      repository.transferBetweenWallets(transferInput),
    ).rejects.toThrow('Ledger creation failed');
  });
});
