export class Money {
  private constructor(
    public readonly amountMinor: bigint,
    public readonly currency: string,
  ) {}

  static of(amountMinor: bigint, currency: string): Money {
    const normalizedCurrency = currency.toUpperCase();

    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) {
      throw new Error('Currency must be a valid three-letter code');
    }

    return new Money(amountMinor, normalizedCurrency);
  }

  add(other: Money): Money {
    this.ensureSameCurrency(other);

    return Money.of(this.amountMinor + other.amountMinor, this.currency);
  }

  subtract(other: Money): Money {
    this.ensureSameCurrency(other);

    return Money.of(this.amountMinor - other.amountMinor, this.currency);
  }

  equals(other: Money): boolean {
    return (
      this.amountMinor === other.amountMinor && this.currency === other.currency
    );
  }

  private ensureSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new Error(
        `Cannot perform arithmetic on ${this.currency} and ${other.currency}`,
      );
    }
  }
}
