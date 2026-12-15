import { Money } from '../value-objects/money';
import { SplitCalculator } from './split-calculator';
import type { CreatedSplitRule } from '../models/split-rule';

describe('SplitCalculator', () => {
  let calculator: SplitCalculator;

  const incomingAmount = Money.of(50000000n, 'NGN');

  const createRule = (
    overrides: Partial<CreatedSplitRule>,
  ): CreatedSplitRule => ({
    id: 'rule-1',
    userId: 'user-123',
    name: 'Test rule',
    type: 'FIXED',
    destinationType: 'WALLET',
    walletId: 'wallet-123',
    beneficiaryId: null,
    fixedAmountKobo: 10000000n,
    percentage: null,
    priority: 1,
    isActive: true,
    ...overrides,
  });

  beforeEach(() => {
    calculator = new SplitCalculator();
  });

  it('calculates fixed allocations', () => {
    const result = calculator.calculate(incomingAmount, [
      createRule({
        fixedAmountKobo: 10000000n,
      }),
    ]);

    expect(result.totalAllocated.amountMinor).toBe(10000000n);
    expect(result.remainingAmount.amountMinor).toBe(40000000n);
    expect(result.allocations).toHaveLength(1);
  });

  it('calculates percentages against the remaining amount', () => {
    const result = calculator.calculate(incomingAmount, [
      createRule({
        fixedAmountKobo: 10000000n,
        priority: 1,
      }),
      createRule({
        id: 'rule-2',
        type: 'PERCENTAGE',
        fixedAmountKobo: null,
        percentage: '20.00',
        priority: 2,
      }),
    ]);

    expect(result.allocations[0].amount.amountMinor).toBe(10000000n);
    expect(result.allocations[1].amount.amountMinor).toBe(8000000n);
    expect(result.remainingAmount.amountMinor).toBe(32000000n);
  });

  it('processes rules by ascending priority', () => {
    const result = calculator.calculate(incomingAmount, [
      createRule({
        id: 'rule-2',
        fixedAmountKobo: 20000000n,
        priority: 2,
      }),
      createRule({
        id: 'rule-1',
        fixedAmountKobo: 10000000n,
        priority: 1,
      }),
    ]);

    expect(result.allocations.map((allocation) => allocation.ruleId)).toEqual([
      'rule-1',
      'rule-2',
    ]);
  });

  it('rejects a fixed allocation exceeding the remaining amount', () => {
    expect(() =>
      calculator.calculate(incomingAmount, [
        createRule({
          fixedAmountKobo: 60000000n,
        }),
      ]),
    ).toThrow('Insufficient remaining amount');
  });

  it('rounds percentage allocations down to the nearest minor unit', () => {
    const result = calculator.calculate(Money.of(101n, 'NGN'), [
      createRule({
        type: 'PERCENTAGE',
        fixedAmountKobo: null,
        percentage: '50.00',
      }),
    ]);

    expect(result.allocations[0].amount.amountMinor).toBe(50n);
    expect(result.remainingAmount.amountMinor).toBe(51n);
  });

  it('rejects a non-positive incoming amount', () => {
    expect(() => calculator.calculate(Money.of(0n, 'NGN'), [])).toThrow(
      'Incoming amount must be positive',
    );
  });
});
