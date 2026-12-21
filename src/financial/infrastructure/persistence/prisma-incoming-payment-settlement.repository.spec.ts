import { PrismaService } from '../../../database/prisma.service';
import { PrismaIncomingPaymentSettlementRepository } from './prisma-incoming-payment-settlement.repository';

import {
  LedgerEntry,
  LedgerEntryDirection,
} from '../../domain/entities/ledger-entry.entity';
import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';
import { Money } from '../../domain/value-objects/money';

import type { IncomingPaymentStatus } from '../../../generated/prisma/client';

type PaymentRecord = {
  id: string;
  provider: string;
  providerTransactionId: string;
  providerRequestReference: string | null;
  incomeAccountId: string;
  amountMinor: bigint;
  currency: string;
  status: IncomingPaymentStatus;
  ledgerTransactionReference: string | null;
};

type LedgerAccountRecord = {
  id: string;
  type: string;
  currency: string;
};

describe('PrismaIncomingPaymentSettlementRepository', () => {
  const paymentRecord: PaymentRecord = {
    id: 'payment-123',
    provider: 'FLUTTERWAVE',
    providerTransactionId: '12345',
    providerRequestReference: 'paysplit-request-123',
    incomeAccountId: 'income-account-123',
    amountMinor: 500000n,
    currency: 'NGN',
    status: 'COMPLETED',
    ledgerTransactionReference: 'FLW-12345',
  };

  type LedgerTransactionCreateArgs = {
    data: {
      reference: string;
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

  const transactionMock = {
    incomingPayment: {
      findUnique: jest.fn<Promise<PaymentRecord | null>, [unknown]>(),
      create: jest.fn<Promise<PaymentRecord>, [unknown]>(),
      update: jest.fn<Promise<PaymentRecord>, [unknown]>(),
    },
    ledgerAccount: {
      findMany: jest.fn<Promise<LedgerAccountRecord[]>, [unknown]>(),
    },
    ledgerTransaction: {
      create: jest.fn<Promise<unknown>, [LedgerTransactionCreateArgs]>(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
    incomingPayment: {
      findUnique: jest.fn<Promise<PaymentRecord | null>, [unknown]>(),
    },
  };

  let repository: PrismaIncomingPaymentSettlementRepository;

  const paymentInput = {
    provider: 'FLUTTERWAVE',
    providerTransactionId: '12345',
    providerRequestReference: 'paysplit-request-123',
    incomeAccountId: 'income-account-123',
    amountMinor: 500000n,
    currency: 'NGN',
  };

  const ledgerTransaction = LedgerTransaction.create({
    reference: 'FLW-12345',
    description: 'Incoming Flutterwave payment',
    entries: [
      LedgerEntry.create({
        accountId: 'clearing-123',
        direction: LedgerEntryDirection.DEBIT,
        amount: Money.of(500000n, 'NGN'),
      }),
      LedgerEntry.create({
        accountId: 'wallet-123',
        direction: LedgerEntryDirection.CREDIT,
        amount: Money.of(500000n, 'NGN'),
      }),
    ],
  });

  beforeEach(() => {
    jest.clearAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof transactionMock) => Promise<unknown>) =>
        callback(transactionMock),
    );

    transactionMock.incomingPayment.findUnique.mockResolvedValue(null);

    transactionMock.incomingPayment.create.mockResolvedValue({
      ...paymentRecord,
      status: 'PROCESSING',
      ledgerTransactionReference: null,
    });

    transactionMock.incomingPayment.update.mockResolvedValue(paymentRecord);

    transactionMock.ledgerAccount.findMany.mockResolvedValue([
      {
        id: 'clearing-123',
        type: 'EXTERNAL_CLEARING',
        currency: 'NGN',
      },
      {
        id: 'wallet-123',
        type: 'WALLET',
        currency: 'NGN',
      },
    ]);

    transactionMock.ledgerTransaction.create.mockResolvedValue({});

    repository = new PrismaIncomingPaymentSettlementRepository(
      prismaMock as unknown as PrismaService,
    );
  });

  it('settles a payment and posts its ledger transaction atomically', async () => {
    const result = await repository.settle({
      payment: paymentInput,
      ledgerTransaction,
    });

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

    expect(transactionMock.incomingPayment.create).toHaveBeenCalledTimes(1);
    expect(transactionMock.ledgerTransaction.create).toHaveBeenCalledTimes(1);
    expect(transactionMock.incomingPayment.update).toHaveBeenCalledTimes(1);

    const paymentCreateCall =
      transactionMock.incomingPayment.create.mock.calls[0][0];

    expect(paymentCreateCall.data).toMatchObject({
      provider: 'FLUTTERWAVE',
      providerTransactionId: '12345',
      incomeAccountId: 'income-account-123',
      amountMinor: 500000n,
      currency: 'NGN',
      status: 'PROCESSING',
    });

    const ledgerCreateCall =
      transactionMock.ledgerTransaction.create.mock.calls[0][0];

    expect(ledgerCreateCall.data).toMatchObject({
      reference: 'FLW-12345',
      currency: 'NGN',
    });

    const ledgerEntries = ledgerCreateCall.data.entries.create;

    expect(ledgerEntries).toHaveLength(2);

    expect(ledgerEntries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          accountId: 'clearing-123',
          direction: 'DEBIT',
          amountMinor: 500000n,
        }),
        expect.objectContaining({
          accountId: 'wallet-123',
          direction: 'CREDIT',
          amountMinor: 500000n,
        }),
      ]),
    );

    expect(transactionMock.incomingPayment.update).toHaveBeenCalledWith({
      where: { id: 'payment-123' },
      data: {
        status: 'COMPLETED',
        ledgerTransactionReference: 'FLW-12345',
      },
    });

    expect(result.status).toBe('COMPLETED');
    expect(result.ledgerTransactionReference).toBe('FLW-12345');
  });

  it('returns an existing completed payment without posting again', async () => {
    transactionMock.incomingPayment.findUnique.mockResolvedValue(paymentRecord);

    const result = await repository.settle({
      payment: paymentInput,
      ledgerTransaction,
    });

    expect(result.status).toBe('COMPLETED');
    expect(result.ledgerTransactionReference).toBe('FLW-12345');

    expect(transactionMock.incomingPayment.create).not.toHaveBeenCalled();
    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
    expect(transactionMock.incomingPayment.update).not.toHaveBeenCalled();
  });

  it('rejects an existing payment that is not completed', async () => {
    transactionMock.incomingPayment.findUnique.mockResolvedValue({
      ...paymentRecord,
      status: 'PROCESSING',
      ledgerTransactionReference: null,
    });

    await expect(
      repository.settle({
        payment: paymentInput,
        ledgerTransaction,
      }),
    ).rejects.toThrow('Incoming payment already exists but is not completed');

    expect(transactionMock.incomingPayment.create).not.toHaveBeenCalled();
    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects mismatched payment and ledger currencies', async () => {
    await expect(
      repository.settle({
        payment: {
          ...paymentInput,
          currency: 'USD',
        },
        ledgerTransaction,
      }),
    ).rejects.toThrow('Payment and ledger currencies do not match');

    expect(transactionMock.incomingPayment.create).not.toHaveBeenCalled();
  });

  it('rejects ledger entries with an incorrect payment amount', async () => {
    const incorrectTransaction = LedgerTransaction.create({
      reference: 'FLW-incorrect-amount',
      entries: [
        LedgerEntry.create({
          accountId: 'clearing-123',
          direction: LedgerEntryDirection.DEBIT,
          amount: Money.of(400000n, 'NGN'),
        }),
        LedgerEntry.create({
          accountId: 'wallet-123',
          direction: LedgerEntryDirection.CREDIT,
          amount: Money.of(400000n, 'NGN'),
        }),
      ],
    });

    await expect(
      repository.settle({
        payment: paymentInput,
        ledgerTransaction: incorrectTransaction,
      }),
    ).rejects.toThrow('Ledger entries must match the incoming payment amount');

    expect(transactionMock.incomingPayment.create).not.toHaveBeenCalled();
    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid external clearing account', async () => {
    transactionMock.ledgerAccount.findMany.mockResolvedValue([
      {
        id: 'clearing-123',
        type: 'WALLET',
        currency: 'NGN',
      },
      {
        id: 'wallet-123',
        type: 'WALLET',
        currency: 'NGN',
      },
    ]);

    await expect(
      repository.settle({
        payment: paymentInput,
        ledgerTransaction,
      }),
    ).rejects.toThrow('Invalid incoming payment ledger accounts');

    expect(transactionMock.incomingPayment.create).not.toHaveBeenCalled();
    expect(transactionMock.ledgerTransaction.create).not.toHaveBeenCalled();
  });

  it('does not mark a payment completed if ledger creation fails', async () => {
    transactionMock.ledgerTransaction.create.mockRejectedValue(
      new Error('Ledger creation failed'),
    );

    await expect(
      repository.settle({
        payment: paymentInput,
        ledgerTransaction,
      }),
    ).rejects.toThrow('Ledger creation failed');

    expect(transactionMock.incomingPayment.update).not.toHaveBeenCalled();
  });
});
