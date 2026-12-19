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
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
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

  it('calculates percentages against the original incoming amount', () => {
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
    expect(result.allocations[1].amount.amountMinor).toBe(10000000n);
    expect(result.remainingAmount.amountMinor).toBe(30000000n);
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

  it('skips a fixed allocation exceeding the remaining amount', () => {
    const result = calculator.calculate(incomingAmount, [
      createRule({
        fixedAmountKobo: 60000000n,
      }),
    ]);

    expect(result.allocations).toHaveLength(0);
    expect(result.outcomes).toHaveLength(1);

    expect(result.outcomes[0]).toMatchObject({
      ruleId: 'rule-1',
      status: 'SKIPPED',
      reason: 'INSUFFICIENT_REMAINING_FUNDS',
    });

    expect(result.remainingAmount.amountMinor).toBe(50000000n);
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

  it('skips an unaffordable fixed allocation and continues', () => {
    const result = calculator.calculate(incomingAmount, [
      createRule({
        id: 'rule-1',
        fixedAmountKobo: 60000000n,
        priority: 1,
      }),
      createRule({
        id: 'rule-2',
        fixedAmountKobo: 10000000n,
        priority: 2,
      }),
    ]);

    expect(result.allocations).toHaveLength(1);
    expect(result.allocations[0].ruleId).toBe('rule-2');

    expect(result.outcomes[0]).toMatchObject({
      ruleId: 'rule-1',
      status: 'SKIPPED',
      reason: 'INSUFFICIENT_REMAINING_FUNDS',
    });

    expect(result.remainingAmount.amountMinor).toBe(40000000n);
  });

  it('skips an unaffordable percentage allocation', () => {
    const result = calculator.calculate(Money.of(10000000n, 'NGN'), [
      createRule({
        id: 'rule-1',
        type: 'FIXED',
        fixedAmountKobo: 8000000n,
        priority: 1,
      }),
      createRule({
        id: 'rule-2',
        type: 'PERCENTAGE',
        fixedAmountKobo: null,
        percentage: '50.00',
        priority: 2,
      }),
    ]);

    expect(result.outcomes[1].status).toBe('SKIPPED');
    expect(result.remainingAmount.amountMinor).toBe(2000000n);
  });

  it('processes equal-priority rules by creation date', () => {
    const result = calculator.calculate(incomingAmount, [
      createRule({
        id: 'newer',
        fixedAmountKobo: 10000000n,
        priority: 1,
        createdAt: new Date('2026-01-02T10:00:00.000Z'),
      }),
      createRule({
        id: 'older',
        fixedAmountKobo: 10000000n,
        priority: 1,
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      }),
    ]);

    expect(result.allocations.map((item) => item.ruleId)).toEqual([
      'older',
      'newer',
    ]);
  });
});
