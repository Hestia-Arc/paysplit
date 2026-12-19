import { GetActiveSplitRulesUseCase } from './get-active-split-rules.use-case';
import type { SplitRuleRepository } from '../ports/split-rule-repository.port';
import { CreatedSplitRule } from 'src/financial/domain/models/split-rule';

describe('GetActiveSplitRulesUseCase', () => {
  let useCase: GetActiveSplitRulesUseCase;
  let findMock: jest.MockedFunction<SplitRuleRepository['findActiveByUserId']>;

  const activeRules: CreatedSplitRule[] = [
    {
      id: 'rule-1',
      userId: 'user-123',
      name: 'Emergency Savings',
      type: 'FIXED',
      destinationType: 'WALLET',
      walletId: 'wallet-123',
      beneficiaryId: null,
      fixedAmountKobo: 500000n,
      percentage: null,
      priority: 1,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 'rule-2',
      userId: 'user-123',
      name: 'Family Support',
      type: 'PERCENTAGE',
      destinationType: 'BENEFICIARY',
      walletId: null,
      beneficiaryId: 'beneficiary-123',
      fixedAmountKobo: null,
      percentage: '10.50',
      priority: 2,
      isActive: true,
      createdAt: new Date(),
    },
  ];

  beforeEach(() => {
    findMock = jest.fn();

    const repository: SplitRuleRepository = {
      create: jest.fn(),
      findActiveByUserId: (userId) => findMock(userId),
    };

    useCase = new GetActiveSplitRulesUseCase(repository);
  });

  it('retrieves active rules belonging to the user', async () => {
    findMock.mockResolvedValue(activeRules);

    const result = await useCase.execute('user-123');

    expect(findMock).toHaveBeenCalledWith('user-123');
    expect(result).toEqual(activeRules);
  });

  it('returns an empty array when the user has no active rules', async () => {
    findMock.mockResolvedValue([]);

    const result = await useCase.execute('user-123');

    expect(result).toEqual([]);
  });

  it('rejects an empty user ID', async () => {
    await expect(useCase.execute('  ')).rejects.toThrow('User ID is required');

    expect(findMock).not.toHaveBeenCalled();
  });

  it('propagates repository errors', async () => {
    findMock.mockRejectedValue(new Error('Database failure'));

    await expect(useCase.execute('user-123')).rejects.toThrow(
      'Database failure',
    );
  });
});
