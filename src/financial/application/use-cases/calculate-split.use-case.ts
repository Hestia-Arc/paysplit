import { Money } from '../../domain/value-objects/money';
import { SplitCalculator } from '../../domain/services/split-calculator';
import type { SplitCalculationResult } from '../../domain/services/split-calculator';
import { GetActiveSplitRulesUseCase } from './get-active-split-rules.use-case';

export interface CalculateSplitInput {
  userId: string;
  amountMinor: bigint;
  currency: string;
}

export class CalculateSplitUseCase {
  constructor(
    private readonly getActiveSplitRules: GetActiveSplitRulesUseCase,
    private readonly splitCalculator: SplitCalculator,
  ) {}

  async execute(input: CalculateSplitInput): Promise<SplitCalculationResult> {
    if (!input.userId.trim()) {
      throw new Error('User ID is required');
    }

    const incomingAmount = Money.of(input.amountMinor, input.currency);

    const activeRules = await this.getActiveSplitRules.execute(input.userId);

    return this.splitCalculator.calculate(incomingAmount, activeRules);
  }
}
