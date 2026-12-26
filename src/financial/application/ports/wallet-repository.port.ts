export interface CreateWalletInput {
  userId: string;
  name: string;
  currency: string;
}

export interface CreatedWallet {
  id: string;
  userId: string;
  name: string;
  currency: string;
  status: string;
  ledgerAccount: {
    id: string;
    code: string;
    name: string;
    type: 'WALLET';
    currency: string;
  };
}

export interface WalletRepository {
  createWithLedgerAccount(input: CreateWalletInput): Promise<CreatedWallet>;
  findByUserAndCurrency(
    userId: string,
    currency: string,
  ): Promise<WalletWithLedgerAccount | null>;
  findById(walletId: string): Promise<WalletWithLedgerAccount | null>;
}

export const WALLET_REPOSITORY = Symbol('WALLET_REPOSITORY');

export interface WalletWithLedgerAccount {
  id: string;
  userId: string;
  currency: string;
  status: string;
  ledgerAccount: {
    id: string;
    type: 'WALLET';
    currency: string;
  };
}
