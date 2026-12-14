import { LedgerEntry, LedgerEntryDirection } from './ledger-entry.entity';
import { LedgerTransaction } from './ledger-transaction.entity';
import { Money } from '../value-objects/money';

describe('LedgerTransaction', () => {
  const createEntry = (
    accountId: string,
    direction: LedgerEntryDirection,
    amount: bigint,
    currency = 'NGN',
  ) =>
    LedgerEntry.create({
      accountId,
      direction,
      amount: Money.of(amount, currency),
    });

  it('creates a balanced transaction', () => {
    const transaction = LedgerTransaction.create({
      reference: 'salary-001',
      description: 'Salary collection',
      entries: [
        createEntry('clearing-001', LedgerEntryDirection.DEBIT, 5000000n),
        createEntry('wallet-001', LedgerEntryDirection.CREDIT, 5000000n),
      ],
    });

    expect(transaction.reference).toBe('salary-001');
    expect(transaction.currency).toBe('NGN');
    expect(transaction.entries).toHaveLength(2);
  });

  it('rejects an unbalanced transaction', () => {
    expect(() =>
      LedgerTransaction.create({
        reference: 'salary-002',
        entries: [
          createEntry('clearing-001', LedgerEntryDirection.DEBIT, 5000000n),
          createEntry('wallet-001', LedgerEntryDirection.CREDIT, 4000000n),
        ],
      }),
    ).toThrow('Ledger transaction is not balanced');
  });

  it('rejects a transaction with fewer than two entries', () => {
    expect(() =>
      LedgerTransaction.create({
        reference: 'salary-003',
        entries: [
          createEntry('wallet-001', LedgerEntryDirection.CREDIT, 5000000n),
        ],
      }),
    ).toThrow('A ledger transaction requires at least two entries');
  });

  it('rejects entries with different currencies', () => {
    expect(() =>
      LedgerTransaction.create({
        reference: 'salary-004',
        entries: [
          createEntry(
            'clearing-001',
            LedgerEntryDirection.DEBIT,
            5000000n,
            'NGN',
          ),
          createEntry(
            'wallet-001',
            LedgerEntryDirection.CREDIT,
            5000000n,
            'USD',
          ),
        ],
      }),
    ).toThrow('All ledger entries must use the same currency');
  });

  it('accepts multiple debits and credits when their totals balance', () => {
    const transaction = LedgerTransaction.create({
      reference: 'salary-005',
      entries: [
        createEntry('clearing-001', LedgerEntryDirection.DEBIT, 5000000n),
        createEntry('fee-account', LedgerEntryDirection.CREDIT, 50000n),
        createEntry('wallet-001', LedgerEntryDirection.CREDIT, 3000000n),
        createEntry('wallet-002', LedgerEntryDirection.CREDIT, 1950000n),
      ],
    });

    expect(transaction.entries).toHaveLength(4);
    expect(transaction.currency).toBe('NGN');
  });

  it('rejects an empty transaction reference', () => {
    expect(() =>
      LedgerTransaction.create({
        reference: ' ',
        entries: [
          createEntry('clearing-001', LedgerEntryDirection.DEBIT, 1000n),
          createEntry('wallet-001', LedgerEntryDirection.CREDIT, 1000n),
        ],
      }),
    ).toThrow('Transaction reference is required');
  });
});
