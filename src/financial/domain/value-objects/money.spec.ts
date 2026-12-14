import { Money } from './money';

describe('Money', () => {
  it('creates money with a normalized currency code', () => {
    const money = Money.of(150000n, 'ngn');

    expect(money.amountMinor).toBe(150000n);
    expect(money.currency).toBe('NGN');
  });

  it('adds money of the same currency', () => {
    const salary = Money.of(5000000n, 'NGN');
    const savings = Money.of(1000000n, 'NGN');

    const result = salary.add(savings);

    expect(result).toEqual(Money.of(6000000n, 'NGN'));
  });

  it('subtracts money and returns another Money object', () => {
    const salary = Money.of(5000000n, 'NGN');
    const savings = Money.of(1000000n, 'NGN');

    const result = salary.subtract(savings);

    expect(result).toEqual(Money.of(4000000n, 'NGN'));
    expect(result).toBeInstanceOf(Money);
  });

  it('rejects arithmetic between different currencies', () => {
    const naira = Money.of(500000n, 'NGN');
    const dollars = Money.of(500000n, 'USD');

    expect(() => naira.add(dollars)).toThrow(
      'Cannot perform arithmetic on NGN and USD',
    );

    expect(() => naira.subtract(dollars)).toThrow(
      'Cannot perform arithmetic on NGN and USD',
    );
  });

  it('rejects invalid currency codes', () => {
    expect(() => Money.of(1000n, 'N')).toThrow(
      'Currency must be a valid three-letter code',
    );
  });

  it('compares money values', () => {
    expect(Money.of(1000n, 'NGN').equals(Money.of(1000n, 'NGN'))).toBe(true);
    expect(Money.of(1000n, 'NGN').equals(Money.of(2000n, 'NGN'))).toBe(false);
  });
});
