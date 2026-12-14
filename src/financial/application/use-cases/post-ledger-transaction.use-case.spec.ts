import { LedgerEntryDirection } from '../../domain/entities/ledger-entry.entity';
import type { LedgerRepository } from '../ports/ledger-repository.port';
import { PostLedgerTransactionUseCase } from './post-ledger-transaction.use-case';

describe('PostLedgerTransactionUseCase', () => {
  let saveMock: jest.MockedFunction<LedgerRepository['save']>;
  let repository: LedgerRepository;
  let useCase: PostLedgerTransactionUseCase;

  beforeEach(() => {
    saveMock = jest.fn().mockResolvedValue(undefined);

    repository = {
      save: (transaction) => saveMock(transaction),
    };

    useCase = new PostLedgerTransactionUseCase(repository);
  });

  it('posts a valid balanced transaction', async () => {
    await useCase.execute({
      reference: 'salary-001',
      description: 'Salary collection',
      entries: [
        {
          accountId: 'clearing-001',
          direction: LedgerEntryDirection.DEBIT,
          amountMinor: 5000000n,
          currency: 'NGN',
        },
        {
          accountId: 'wallet-001',
          direction: LedgerEntryDirection.CREDIT,
          amountMinor: 5000000n,
          currency: 'NGN',
        },
      ],
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: 'salary-001',
        currency: 'NGN',
      }),
    );
  });

  it('does not save an unbalanced transaction', async () => {
    await expect(
      useCase.execute({
        reference: 'salary-002',
        entries: [
          {
            accountId: 'clearing-001',
            direction: LedgerEntryDirection.DEBIT,
            amountMinor: 5000000n,
            currency: 'NGN',
          },
          {
            accountId: 'wallet-001',
            direction: LedgerEntryDirection.CREDIT,
            amountMinor: 4000000n,
            currency: 'NGN',
          },
        ],
      }),
    ).rejects.toThrow('Ledger transaction is not balanced');

    expect(saveMock).not.toHaveBeenCalled();
  });

  it('does not save a transaction with mixed currencies', async () => {
    await expect(
      useCase.execute({
        reference: 'salary-003',
        entries: [
          {
            accountId: 'clearing-001',
            direction: LedgerEntryDirection.DEBIT,
            amountMinor: 5000000n,
            currency: 'NGN',
          },
          {
            accountId: 'wallet-001',
            direction: LedgerEntryDirection.CREDIT,
            amountMinor: 5000000n,
            currency: 'USD',
          },
        ],
      }),
    ).rejects.toThrow('All ledger entries must use the same currency');

    expect(saveMock).not.toHaveBeenCalled();
  });

  it('does not save an entry with a non-positive amount', async () => {
    await expect(
      useCase.execute({
        reference: 'salary-004',
        entries: [
          {
            accountId: 'clearing-001',
            direction: LedgerEntryDirection.DEBIT,
            amountMinor: 0n,
            currency: 'NGN',
          },
          {
            accountId: 'wallet-001',
            direction: LedgerEntryDirection.CREDIT,
            amountMinor: 0n,
            currency: 'NGN',
          },
        ],
      }),
    ).rejects.toThrow('Ledger entry amount must be greater than zero');

    expect(saveMock).not.toHaveBeenCalled();
  });
});
