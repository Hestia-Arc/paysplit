import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';

export interface LedgerRepository {
  save(transaction: LedgerTransaction): Promise<void>;
}

export const LEDGER_REPOSITORY = Symbol('LEDGER_REPOSITORY');
