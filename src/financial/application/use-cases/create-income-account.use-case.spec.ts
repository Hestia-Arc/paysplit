import { CreateIncomeAccountUseCase } from './create-income-account.use-case';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';
import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type { IncomeAccount } from '../../domain/models/income-account';
import { CreateIncomeAccountInput } from '../ports/income-account-provider.port';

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
    providerName: string;
    createIncomeAccount: jest.Mock;
    retryIncomeAccount: jest.Mock;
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
      providerName: 'PAYSTACK',
      createIncomeAccount: jest.fn(),
      retryIncomeAccount: jest.fn(),
    };

    useCase = new CreateIncomeAccountUseCase(
      userRepository as unknown as UserRepository,
      incomeAccountRepository as unknown as IncomeAccountRepository,
      incomeAccountProvider,
    );
  });

  it('should return an existing active account without calling the provider', async () => {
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
    expect(incomeAccountProvider.createIncomeAccount).not.toHaveBeenCalled();
    expect(incomeAccountProvider.retryIncomeAccount).not.toHaveBeenCalled();
  });

  it('should retry an existing pending account without creating another provider customer', async () => {
    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue(
      existingAccount,
    );
    incomeAccountProvider.retryIncomeAccount.mockResolvedValue({
      providerReference: existingAccount.providerReference!,
      accountNumber: null,
      accountName: null,
      bankName: null,
      status: 'PENDING',
    });
    incomeAccountRepository.update.mockResolvedValue(existingAccount);

    await useCase.execute(user.id);

    expect(incomeAccountProvider.createIncomeAccount).not.toHaveBeenCalled();
    expect(incomeAccountProvider.retryIncomeAccount).toHaveBeenCalledWith(
      expect.objectContaining({ currency: 'NGN' }),
      existingAccount.providerReference,
      expect.any(Function),
    );
  });

  it('should retry an existing failed account', async () => {
    const failedAccount: IncomeAccount = {
      ...existingAccount,
      status: 'FAILED',
    };

    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue(
      failedAccount,
    );
    incomeAccountProvider.retryIncomeAccount.mockResolvedValue({
      providerReference: failedAccount.providerReference!,
      accountNumber: null,
      accountName: null,
      bankName: null,
      status: 'PENDING',
    });
    incomeAccountRepository.update.mockResolvedValue(existingAccount);

    await useCase.execute(user.id);

    expect(incomeAccountProvider.retryIncomeAccount).toHaveBeenCalled();
    expect(incomeAccountProvider.createIncomeAccount).not.toHaveBeenCalled();
  });

  it('should reject an existing account belonging to another provider', async () => {
    incomeAccountRepository.findByUserAndCurrency.mockResolvedValue({
      ...existingAccount,
      provider: 'PAYSTACK',
    });
    incomeAccountProvider.providerName = 'FLUTTERWAVE';

    await expect(useCase.execute(user.id)).rejects.toThrow(
      'This income account belongs to PAYSTACK. It cannot be retried through FLUTTERWAVE.',
    );

    expect(incomeAccountProvider.retryIncomeAccount).not.toHaveBeenCalled();
  });

  it('should require exactly one identity identifier for Flutterwave', async () => {
    incomeAccountProvider.providerName = 'FLUTTERWAVE';

    await expect(useCase.execute(user.id)).rejects.toThrow(
      'Provide exactly one of BVN or NIN for Flutterwave.',
    );

    await expect(
      useCase.execute(user.id, {
        bvn: '22222223883',
        nin: '12345678901',
      }),
    ).rejects.toThrow('Provide exactly one of BVN or NIN for Flutterwave.');

    expect(incomeAccountProvider.createIncomeAccount).not.toHaveBeenCalled();
  });

  it('should allow one identity identifier for Flutterwave', async () => {
    incomeAccountProvider.providerName = 'FLUTTERWAVE';
    incomeAccountProvider.createIncomeAccount.mockImplementation(
      async (
        _input: CreateIncomeAccountInput,
        onProgress: (providerReference: string) => Promise<void>,
      ) => {
        await onProgress('FLW_test123');

        return {
          providerReference: 'FLW_test123',
          accountNumber: '1234567890',
          accountName: 'Test User',
          bankName: 'Test Bank',
          status: 'ACTIVE',
        };
      },
    );

    incomeAccountRepository.update.mockResolvedValue({
      ...existingAccount,
      provider: 'FLUTTERWAVE',
      providerReference: 'FLW_test123',
      accountNumber: '1234567890',
      accountName: 'Test User',
      bankName: 'Test Bank',
      status: 'ACTIVE',
    });

    incomeAccountRepository.create.mockResolvedValue({
      ...existingAccount,
      provider: 'FLUTTERWAVE',
      providerReference: null,
      accountNumber: null,
      accountName: null,
      bankName: null,
      status: 'PENDING',
    });

    await useCase.execute(user.id, { bvn: '22222223883' });

    expect(incomeAccountProvider.createIncomeAccount).toHaveBeenCalledWith(
      expect.objectContaining({ bvn: '22222223883' }),
      expect.any(Function),
    );
  });

  it('should not accept BVN or NIN for Paystack', async () => {
    await expect(
      useCase.execute(user.id, { bvn: '22222223883' }),
    ).rejects.toThrow('BVN and NIN must not be supplied for Paystack.');

    expect(incomeAccountProvider.createIncomeAccount).not.toHaveBeenCalled();
  });
});
