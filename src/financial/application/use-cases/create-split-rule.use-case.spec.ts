import { CreateSplitRuleUseCase } from './create-split-rule.use-case';
import type {
  CreateSplitRuleInput,
  SplitRuleRepository,
} from '../ports/split-rule-repository.port';
import type { CreatedSplitRule } from '../../domain/models/split-rule';

describe('CreateSplitRuleUseCase', () => {
  let useCase: CreateSplitRuleUseCase;
  let createMock: jest.MockedFunction<SplitRuleRepository['create']>;

  const fixedInput: CreateSplitRuleInput = {
    userId: 'user-123',
    name: 'Emergency Savings',
    type: 'FIXED',
    destinationType: 'WALLET',
    walletId: 'wallet-123',
    fixedAmountKobo: 500000n,
  };

  const percentageInput: CreateSplitRuleInput = {
    userId: 'user-123',
    name: 'Family Support',
    type: 'PERCENTAGE',
    destinationType: 'BENEFICIARY',
    beneficiaryId: 'beneficiary-123',
    percentage: '10.50',
  };

  const createdRule: CreatedSplitRule = {
    id: 'rule-123',
    userId: 'user-123',
    name: 'Emergency Savings',
    type: 'FIXED',
    destinationType: 'WALLET',
    walletId: 'wallet-123',
    beneficiaryId: null,
    fixedAmountKobo: 500000n,
    percentage: null,
    priority: 0,
    isActive: true,
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
  };

  beforeEach(() => {
    createMock = jest.fn();

    const repository: SplitRuleRepository = {
      create: (input) => createMock(input),
    };

    useCase = new CreateSplitRuleUseCase(repository);
  });

  it('creates a valid fixed split rule', async () => {
    createMock.mockResolvedValue(createdRule);

    const result = await useCase.execute(fixedInput);

    expect(createMock).toHaveBeenCalledWith({
      ...fixedInput,
      priority: 0,
    });
    expect(result).toEqual(createdRule);
  });

  it('creates a valid percentage split rule', async () => {
    createMock.mockResolvedValue({
      ...createdRule,
      type: 'PERCENTAGE',
      destinationType: 'BENEFICIARY',
      walletId: null,
      beneficiaryId: 'beneficiary-123',
      fixedAmountKobo: null,
      percentage: '10.50',
    });

    await useCase.execute(percentageInput);

    expect(createMock).toHaveBeenCalledWith({
      ...percentageInput,
      priority: 0,
    });
  });

  it('trims the rule name', async () => {
    createMock.mockResolvedValue(createdRule);

    await useCase.execute({
      ...fixedInput,
      name: '  Emergency Savings  ',
    });

    expect(createMock).toHaveBeenCalledWith({
      ...fixedInput,
      name: 'Emergency Savings',
      priority: 0,
    });
  });

  it('rejects an empty user ID', async () => {
    await expect(
      useCase.execute({ ...fixedInput, userId: '  ' }),
    ).rejects.toThrow('User ID is required');
  });

  it('rejects an empty rule name', async () => {
    await expect(
      useCase.execute({ ...fixedInput, name: '  ' }),
    ).rejects.toThrow('Split rule name is required');
  });

  it('rejects a zero or negative fixed amount', async () => {
    for (const amount of [0n, -100n]) {
      await expect(
        useCase.execute({
          ...fixedInput,
          fixedAmountKobo: amount,
        }),
      ).rejects.toThrow('A fixed rule requires a positive fixed amount only');
    }
  });

  it('rejects a fixed rule containing a percentage', async () => {
    await expect(
      useCase.execute({
        ...fixedInput,
        percentage: '10',
      }),
    ).rejects.toThrow('A fixed rule requires a positive fixed amount only');
  });

  it('rejects percentages outside the allowed range', async () => {
    for (const percentage of ['0', '-5', '100.01', 'abc']) {
      await expect(
        useCase.execute({
          ...percentageInput,
          percentage,
        }),
      ).rejects.toThrow(
        'A percentage rule requires a percentage greater than 0 and at most 100',
      );
    }
  });

  it('rejects a percentage rule containing a fixed amount', async () => {
    await expect(
      useCase.execute({
        ...percentageInput,
        fixedAmountKobo: 100n,
      }),
    ).rejects.toThrow(
      'A percentage rule requires a percentage greater than 0 and at most 100',
    );
  });

  it('rejects a wallet destination without a wallet ID', async () => {
    await expect(
      useCase.execute({
        ...fixedInput,
        walletId: undefined,
      }),
    ).rejects.toThrow('A wallet destination requires a wallet ID only');
  });

  it('rejects a wallet destination containing a beneficiary ID', async () => {
    await expect(
      useCase.execute({
        ...fixedInput,
        beneficiaryId: 'beneficiary-123',
      }),
    ).rejects.toThrow('A wallet destination requires a wallet ID only');
  });

  it('rejects a beneficiary destination without a beneficiary ID', async () => {
    await expect(
      useCase.execute({
        ...percentageInput,
        beneficiaryId: undefined,
      }),
    ).rejects.toThrow(
      'A beneficiary destination requires a beneficiary ID only',
    );
  });

  it('rejects a beneficiary destination containing a wallet ID', async () => {
    await expect(
      useCase.execute({
        ...percentageInput,
        walletId: 'wallet-123',
      }),
    ).rejects.toThrow(
      'A beneficiary destination requires a beneficiary ID only',
    );
  });

  it('rejects a negative priority', async () => {
    await expect(
      useCase.execute({
        ...fixedInput,
        priority: -1,
      }),
    ).rejects.toThrow('Priority must be a non-negative integer');
  });

  it('rejects a non-integer priority', async () => {
    await expect(
      useCase.execute({
        ...fixedInput,
        priority: 1.5,
      }),
    ).rejects.toThrow('Priority must be a non-negative integer');
  });

  it('propagates repository errors', async () => {
    createMock.mockRejectedValue(new Error('Database failure'));

    await expect(useCase.execute(fixedInput)).rejects.toThrow(
      'Database failure',
    );
  });

  it('does not call the repository when validation fails', async () => {
    await expect(
      useCase.execute({
        ...fixedInput,
        fixedAmountKobo: 0n,
      }),
    ).rejects.toThrow();

    expect(createMock).not.toHaveBeenCalled();
  });
});
