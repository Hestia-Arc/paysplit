import { Money } from '../../domain/value-objects/money';
import type { LedgerRepository } from '../ports/ledger-repository.port';

export class GetWalletBalanceUseCase {
  constructor(private readonly ledgerRepository: LedgerRepository) {}

  async execute(accountId: string): Promise<Money | null> {
    if (!accountId.trim()) {
      throw new Error('Ledger account ID is required');
    }

    return this.ledgerRepository.getWalletBalance(accountId);
  }
}
