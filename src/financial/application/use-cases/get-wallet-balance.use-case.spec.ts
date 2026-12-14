import type { LedgerRepository } from '../ports/ledger-repository.port';
import { Money } from '../../domain/value-objects/money';
import { GetWalletBalanceUseCase } from './get-wallet-balance.use-case';

describe('GetWalletBalanceUseCase', () => {
  let getBalanceMock: jest.MockedFunction<LedgerRepository['getWalletBalance']>;
  let repository: LedgerRepository;
  let useCase: GetWalletBalanceUseCase;

  beforeEach(() => {
    getBalanceMock = jest.fn().mockResolvedValue(null);

    repository = {
      save: () => Promise.resolve(),
      getWalletBalance: (accountId) => getBalanceMock(accountId),
    };

    useCase = new GetWalletBalanceUseCase(repository);
  });

  it('returns the wallet balance', async () => {
    const expectedBalance = Money.of(130000n, 'NGN');
    getBalanceMock.mockResolvedValue(expectedBalance);

    const result = await useCase.execute('account-123');

    expect(result).toEqual(expectedBalance);
    expect(getBalanceMock).toHaveBeenCalledWith('account-123');
  });

  it('returns null when the account does not exist', async () => {
    getBalanceMock.mockResolvedValue(null);

    const result = await useCase.execute('missing-account');

    expect(result).toBeNull();
  });

  it('rejects an empty account ID', async () => {
    await expect(useCase.execute(' ')).rejects.toThrow(
      'Ledger account ID is required',
    );

    expect(getBalanceMock).not.toHaveBeenCalled();
  });
});
