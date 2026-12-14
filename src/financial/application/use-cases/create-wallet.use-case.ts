import type {
  CreateWalletInput,
  CreatedWallet,
  WalletRepository,
} from '../ports/wallet-repository.port';

export class CreateWalletUseCase {
  constructor(private readonly walletRepository: WalletRepository) {}

  async execute(input: CreateWalletInput): Promise<CreatedWallet> {
    if (!input.userId.trim()) {
      throw new Error('User ID is required');
    }

    const name = input.name.trim();

    if (!name) {
      throw new Error('Wallet name is required');
    }

    const currency = input.currency.toUpperCase();

    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new Error('Currency must be a valid three-letter code');
    }

    return this.walletRepository.createWithLedgerAccount({
      userId: input.userId,
      name,
      currency,
    });
  }
}
