import { Money } from '../../domain/value-objects/money';
import { SplitCalculator } from '../../domain/services/split-calculator';
import type { CreatedSplitRule } from '../../domain/models/split-rule';
import { GetActiveSplitRulesUseCase } from './get-active-split-rules.use-case';
import { CalculateSplitUseCase } from './calculate-split.use-case';

describe('CalculateSplitUseCase', () => {
  let useCase: CalculateSplitUseCase;
  let getActiveRulesMock: jest.MockedFunction<
    GetActiveSplitRulesUseCase['execute']
  >;

  const activeRules: CreatedSplitRule[] = [
    {
      id: 'rule-1',
      userId: 'user-123',
      name: 'Savings',
      type: 'FIXED',
      destinationType: 'WALLET',
      walletId: 'wallet-123',
      beneficiaryId: null,
      fixedAmountKobo: 10000000n,
      percentage: null,
      priority: 1,
      isActive: true,
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
    },
  ];

  beforeEach(() => {
    getActiveRulesMock = jest.fn();

    const getActiveRules = {
      execute: getActiveRulesMock,
    } as unknown as GetActiveSplitRulesUseCase;

    useCase = new CalculateSplitUseCase(getActiveRules, new SplitCalculator());
  });

  it('retrieves active rules and calculates the split', async () => {
    getActiveRulesMock.mockResolvedValue(activeRules);

    const result = await useCase.execute({
      userId: 'user-123',
      amountMinor: 50000000n,
      currency: 'NGN',
    });

    expect(getActiveRulesMock).toHaveBeenCalledWith('user-123');
    expect(result.incomingAmount).toEqual(Money.of(50000000n, 'NGN'));
    expect(result.totalAllocated.amountMinor).toBe(10000000n);
    expect(result.remainingAmount.amountMinor).toBe(40000000n);
  });

  it('calculates successfully when the user has no active rules', async () => {
    getActiveRulesMock.mockResolvedValue([]);

    const result = await useCase.execute({
      userId: 'user-123',
      amountMinor: 50000000n,
      currency: 'NGN',
    });

    expect(result.allocations).toHaveLength(0);
    expect(result.totalAllocated.amountMinor).toBe(0n);
    expect(result.remainingAmount.amountMinor).toBe(50000000n);
  });

  it('rejects an empty user ID', async () => {
    await expect(
      useCase.execute({
        userId: ' ',
        amountMinor: 50000000n,
        currency: 'NGN',
      }),
    ).rejects.toThrow('User ID is required');

    expect(getActiveRulesMock).not.toHaveBeenCalled();
  });

  it('propagates errors from retrieving active rules', async () => {
    getActiveRulesMock.mockRejectedValue(new Error('Database failure'));

    await expect(
      useCase.execute({
        userId: 'user-123',
        amountMinor: 50000000n,
        currency: 'NGN',
      }),
    ).rejects.toThrow('Database failure');
  });
});
