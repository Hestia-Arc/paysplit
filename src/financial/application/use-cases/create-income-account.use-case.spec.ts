import { CreateIncomeAccountUseCase } from './create-income-account.use-case';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';
import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type { IncomeAccount } from '../../domain/models/income-account';

describe('CreateIncomeAccountUseCase', () => {
  let useCase: CreateIncomeAccountUseCase;

  let userRepository: {
    findById: jest.Mock;
  };

  let incomeAccountRepository: {
    findByUserAndCurrency: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };

  let incomeAccountProvider: {
    createCustomer: jest.Mock;
    assignDedicatedAccount: jest.Mock;
  };

  const user = {
    id: 'user-123',
    email: 'user@example.com',
    firstName: 'Test',
    lastName: 'User',
    phone: '08012345678',
    countryCode: 'NG',
    kycStatus: 'APPROVED',
  };

  const existingAccount: IncomeAccount = {
    id: 'income-account-123',
    userId: 'user-123',
    provider: 'PAYSTACK',
    providerReference: 'CUS_test123',
    accountNumber: null,
    accountName: null,
    bankName: null,
    currency: 'NGN',
    status: 'PENDING',
  };

  beforeEach(() => {
    userRepository = {
      findById: jest.fn().mockResolvedValue(user),
    };

    incomeAccountRepository = {
      findByUserAndCurrency: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
    };

    incomeAccountProvider = {
      createCustomer: jest.fn(),
      assignDedicatedAccount: jest.fn().mockResolvedValue(undefined),
    };

    useCase = new CreateIncomeAccountUseCase(
      userRepository as unknown as UserRepository,
      incomeAccountRepository as unknown as IncomeAccountRepository,
      incomeAccountProvider,
    );
  });

  it('should return an existing active income account without calling Paystack', async () => {
    const activeAccount: IncomeAccount = {
      ...existingAccount,
      status: 'ACTIVE',
      accountNumber: '0123456789',
      accountName: 'Test User',
      bankName: 'Test Bank',
    };

    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue(
      activeAccount,
    );

    const result = await useCase.execute(user.id);

    expect(result).toEqual(activeAccount);

    expect(incomeAccountProvider.createCustomer).not.toHaveBeenCalled();
    expect(incomeAccountProvider.assignDedicatedAccount).not.toHaveBeenCalled();
  });

  it('should retry assignment for an existing pending account', async () => {
    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue(
      existingAccount,
    );

    const result = await useCase.execute(user.id);

    expect(result).toEqual(existingAccount);

    expect(incomeAccountProvider.createCustomer).not.toHaveBeenCalled();

    expect(incomeAccountProvider.assignDedicatedAccount).toHaveBeenCalledWith(
      existingAccount.providerReference,
      'NGN',
    );
  });

  it('should not create another Paystack customer when retrying assignment', async () => {
    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue(
      existingAccount,
    );

    await useCase.execute(user.id);

    expect(incomeAccountProvider.createCustomer).not.toHaveBeenCalled();
  });

  it('should retry assignment for an existing failed account', async () => {
    const failedAccount: IncomeAccount = {
      ...existingAccount,
      status: 'FAILED',
    };

    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue(
      failedAccount,
    );

    const result = await useCase.execute(user.id);

    expect(result).toEqual(failedAccount);

    expect(incomeAccountProvider.createCustomer).not.toHaveBeenCalled();

    expect(incomeAccountProvider.assignDedicatedAccount).toHaveBeenCalledWith(
      failedAccount.providerReference,
      'NGN',
    );
  });
});
