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
}

export const WALLET_REPOSITORY = Symbol('WALLET_REPOSITORY');
