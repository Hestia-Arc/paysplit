import { LedgerEntry, LedgerEntryDirection } from './ledger-entry.entity';
import { Money } from '../value-objects/money';

describe('LedgerEntry', () => {
  it('creates an entry with a positive amount', () => {
    const entry = LedgerEntry.create({
      accountId: 'wallet-001',
      direction: LedgerEntryDirection.CREDIT,
      amount: Money.of(5000000n, 'NGN'),
    });

    expect(entry.accountId).toBe('wallet-001');
    expect(entry.direction).toBe(LedgerEntryDirection.CREDIT);
    expect(entry.amount).toEqual(Money.of(5000000n, 'NGN'));
  });

  it('rejects a zero amount', () => {
    expect(() =>
      LedgerEntry.create({
        accountId: 'wallet-001',
        direction: LedgerEntryDirection.CREDIT,
        amount: Money.of(0n, 'NGN'),
      }),
    ).toThrow('Ledger entry amount must be greater than zero');
  });

  it('rejects a negative amount', () => {
    expect(() =>
      LedgerEntry.create({
        accountId: 'wallet-001',
        direction: LedgerEntryDirection.DEBIT,
        amount: Money.of(-1000n, 'NGN'),
      }),
    ).toThrow('Ledger entry amount must be greater than zero');
  });

  it('rejects an empty account ID', () => {
    expect(() =>
      LedgerEntry.create({
        accountId: ' ',
        direction: LedgerEntryDirection.CREDIT,
        amount: Money.of(1000n, 'NGN'),
      }),
    ).toThrow('Ledger account ID is required');
  });
});
