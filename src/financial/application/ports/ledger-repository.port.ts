import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';
import { Money } from '../../domain/value-objects/money';

export interface LedgerRepository {
  save(transaction: LedgerTransaction): Promise<void>;
  getWalletBalance(accountId: string): Promise<Money | null>;
  getOrCreateExternalClearingAccount(currency: string): Promise<string>;
}

export const LEDGER_REPOSITORY = Symbol('LEDGER_REPOSITORY');
