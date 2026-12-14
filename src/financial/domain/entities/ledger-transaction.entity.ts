import { LedgerEntry, LedgerEntryDirection } from './ledger-entry.entity';

export interface LedgerTransactionProps {
  reference: string;
  description?: string;
  entries: LedgerEntry[];
}

export class LedgerTransaction {
  private constructor(
    public readonly reference: string,
    public readonly description: string | undefined,
    public readonly currency: string,
    public readonly entries: readonly LedgerEntry[],
  ) {}

  static create(props: LedgerTransactionProps): LedgerTransaction {
    if (!props.reference.trim()) {
      throw new Error('Transaction reference is required');
    }

    if (props.entries.length < 2) {
      throw new Error('A ledger transaction requires at least two entries');
    }

    const currency = props.entries[0].amount.currency;

    for (const entry of props.entries) {
      if (entry.amount.currency !== currency) {
        throw new Error('All ledger entries must use the same currency');
      }
    }

    const totalDebits = props.entries
      .filter((entry) => entry.direction === LedgerEntryDirection.DEBIT)
      .reduce((total, entry) => total + entry.amount.amountMinor, 0n);

    const totalCredits = props.entries
      .filter((entry) => entry.direction === LedgerEntryDirection.CREDIT)
      .reduce((total, entry) => total + entry.amount.amountMinor, 0n);

    if (totalDebits !== totalCredits) {
      throw new Error('Ledger transaction is not balanced');
    }

    return new LedgerTransaction(props.reference, props.description, currency, [
      ...props.entries,
    ]);
  }
}
