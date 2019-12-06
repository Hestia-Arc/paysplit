import { ProcessIncomeAccountAssignmentUseCase } from './process-income-account-assignment.use-case';
import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type { IncomeAccount } from '../../domain/models/income-account';

describe('ProcessIncomeAccountAssignmentUseCase', () => {
  let repository: jest.Mocked<IncomeAccountRepository>;
  let useCase: ProcessIncomeAccountAssignmentUseCase;

  const pendingAccount: IncomeAccount = {
    id: 'income-account-1',
    userId: 'user-1',
    provider: 'PAYSTACK',
    providerReference: 'CUS_test123',
    accountNumber: null,
    accountName: null,
    bankName: null,
    currency: 'NGN',
    status: 'PENDING',
  };

  beforeEach(() => {
    repository = {
      findByUserAndCurrency: jest.fn(),
      findByProviderAndReference: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };

    useCase = new ProcessIncomeAccountAssignmentUseCase(repository);
  });

  it('activates the income account after successful assignment', async () => {
    const activeAccount: IncomeAccount = {
      ...pendingAccount,
      accountNumber: '0123456789',
      accountName: 'Test Customer',
      bankName: 'Test Bank',
      status: 'ACTIVE',
    };

    repository.findByProviderAndReference.mockResolvedValue(pendingAccount);
    repository.update.mockResolvedValue(activeAccount);

    const result = await useCase.execute({
      provider: 'PAYSTACK',
      providerReference: 'CUS_test123',
      status: 'ACTIVE',
      accountNumber: '0123456789',
      accountName: 'Test Customer',
      bankName: 'Test Bank',
    });

    expect(result).toEqual(activeAccount);
    expect(repository.update.mock.calls).toContainEqual([
      'income-account-1',
      {
        status: 'ACTIVE',
        accountNumber: '0123456789',
        accountName: 'Test Customer',
        bankName: 'Test Bank',
      },
    ]);
  });

  it('marks the income account as failed', async () => {
    const failedAccount: IncomeAccount = {
      ...pendingAccount,
      status: 'FAILED',
    };

    repository.findByProviderAndReference.mockResolvedValue(pendingAccount);
    repository.update.mockResolvedValue(failedAccount);

    const result = await useCase.execute({
      provider: 'PAYSTACK',
      providerReference: 'CUS_test123',
      status: 'FAILED',
    });

    expect(result).toEqual(failedAccount);
    expect(repository.update.mock.calls).toContainEqual([
      'income-account-1',
      { status: 'FAILED' },
    ]);
  });

  it('does not downgrade an active account after a failure event', async () => {
    const activeAccount: IncomeAccount = {
      ...pendingAccount,
      accountNumber: '0123456789',
      accountName: 'Test Customer',
      bankName: 'Test Bank',
      status: 'ACTIVE',
    };

    repository.findByProviderAndReference.mockResolvedValue(activeAccount);

    const result = await useCase.execute({
      provider: 'PAYSTACK',
      providerReference: 'CUS_test123',
      status: 'FAILED',
    });

    expect(result).toEqual(activeAccount);
    expect(repository.update.mock.calls).toHaveLength(0);
  });

  it('allows a failed account to become active after a successful assignment', async () => {
    const failedAccount: IncomeAccount = {
      ...pendingAccount,
      status: 'FAILED',
    };

    const activeAccount: IncomeAccount = {
      ...pendingAccount,
      accountNumber: '0123456789',
      accountName: 'Test Customer',
      bankName: 'Test Bank',
      status: 'ACTIVE',
    };

    repository.findByProviderAndReference.mockResolvedValue(failedAccount);
    repository.update.mockResolvedValue(activeAccount);

    const result = await useCase.execute({
      provider: 'PAYSTACK',
      providerReference: 'CUS_test123',
      status: 'ACTIVE',
      accountNumber: '0123456789',
      accountName: 'Test Customer',
      bankName: 'Test Bank',
    });

    expect(result).toEqual(activeAccount);
    expect(repository.update.mock.calls.length).toBeGreaterThan(0);
  });

  it('throws when no income account matches the provider reference', async () => {
    repository.findByProviderAndReference.mockResolvedValue(null);

    await expect(
      useCase.execute({
        provider: 'PAYSTACK',
        providerReference: 'CUS_unknown',
        status: 'FAILED',
      }),
    ).rejects.toThrow('Income account not found for provider reference');

    expect(repository.update.mock.calls).toHaveLength(0);
  });
});
