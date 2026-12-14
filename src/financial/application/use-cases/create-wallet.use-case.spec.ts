import type {
  CreatedWallet,
  WalletRepository,
} from '../ports/wallet-repository.port';
import { CreateWalletUseCase } from './create-wallet.use-case';

describe('CreateWalletUseCase', () => {
  let createMock: jest.MockedFunction<
    WalletRepository['createWithLedgerAccount']
  >;
  let repository: WalletRepository;
  let useCase: CreateWalletUseCase;

  beforeEach(() => {
    createMock = jest.fn();

    repository = {
      createWithLedgerAccount: (input) => createMock(input),
    };

    useCase = new CreateWalletUseCase(repository);
  });

  it('creates a wallet with normalized input', async () => {
    const expectedWallet: CreatedWallet = {
      id: 'wallet-123',
      userId: 'user-123',
      name: 'Emergency Savings',
      currency: 'NGN',
      status: 'ACTIVE',
      ledgerAccount: {
        id: 'account-123',
        code: 'WALLET-wallet-123',
        name: 'Emergency Savings',
        type: 'WALLET',
        currency: 'NGN',
      },
    };

    createMock.mockResolvedValue(expectedWallet);

    const result = await useCase.execute({
      userId: 'user-123',
      name: ' Emergency Savings ',
      currency: 'ngn',
    });

    expect(result).toEqual(expectedWallet);
    expect(createMock).toHaveBeenCalledWith({
      userId: 'user-123',
      name: 'Emergency Savings',
      currency: 'NGN',
    });
  });

  it('rejects an empty user ID', async () => {
    await expect(
      useCase.execute({
        userId: ' ',
        name: 'Emergency Savings',
        currency: 'NGN',
      }),
    ).rejects.toThrow('User ID is required');

    expect(createMock).not.toHaveBeenCalled();
  });

  it('rejects an empty wallet name', async () => {
    await expect(
      useCase.execute({
        userId: 'user-123',
        name: ' ',
        currency: 'NGN',
      }),
    ).rejects.toThrow('Wallet name is required');

    expect(createMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid currency', async () => {
    await expect(
      useCase.execute({
        userId: 'user-123',
        name: 'Emergency Savings',
        currency: 'NIGERIA',
      }),
    ).rejects.toThrow('Currency must be a valid three-letter code');

    expect(createMock).not.toHaveBeenCalled();
  });

  it('propagates repository failures', async () => {
    createMock.mockRejectedValue(new Error('Database operation failed'));

    await expect(
      useCase.execute({
        userId: 'user-123',
        name: 'Emergency Savings',
        currency: 'NGN',
      }),
    ).rejects.toThrow('Database operation failed');
  });
});
