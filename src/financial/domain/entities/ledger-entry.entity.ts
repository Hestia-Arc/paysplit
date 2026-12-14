import { Money } from '../value-objects/money';

export enum LedgerEntryDirection {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
}

export interface LedgerEntryProps {
  accountId: string;
  direction: LedgerEntryDirection;
  amount: Money;
}

export class LedgerEntry {
  private constructor(
    public readonly accountId: string,
    public readonly direction: LedgerEntryDirection,
    public readonly amount: Money,
  ) {}

  static create(props: LedgerEntryProps): LedgerEntry {
    if (!props.accountId.trim()) {
      throw new Error('Ledger account ID is required');
    }

    if (props.amount.amountMinor <= 0n) {
      throw new Error('Ledger entry amount must be greater than zero');
    }

    return new LedgerEntry(props.accountId, props.direction, props.amount);
  }
}
