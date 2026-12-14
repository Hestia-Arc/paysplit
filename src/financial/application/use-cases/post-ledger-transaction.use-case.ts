import {
  LedgerEntry,
  LedgerEntryDirection,
} from '../../domain/entities/ledger-entry.entity';
import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';
import { Money } from '../../domain/value-objects/money';
import type { LedgerRepository } from '../ports/ledger-repository.port';

export interface PostLedgerTransactionInput {
  reference: string;
  description?: string;
  entries: {
    accountId: string;
    direction: LedgerEntryDirection;
    amountMinor: bigint;
    currency: string;
  }[];
}

export class PostLedgerTransactionUseCase {
  constructor(private readonly ledgerRepository: LedgerRepository) {}

  async execute(input: PostLedgerTransactionInput): Promise<void> {
    const entries = input.entries.map((entry) =>
      LedgerEntry.create({
        accountId: entry.accountId,
        direction: entry.direction,
        amount: Money.of(entry.amountMinor, entry.currency),
      }),
    );

    const transaction = LedgerTransaction.create({
      reference: input.reference,
      description: input.description,
      entries,
    });

    await this.ledgerRepository.save(transaction);
  }
}
