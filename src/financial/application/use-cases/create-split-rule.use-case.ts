import { CreatedSplitRule } from 'src/financial/domain/models/split-rule';
import type {
  CreateSplitRuleInput,
  SplitRuleRepository,
} from '../ports/split-rule-repository.port';

export class CreateSplitRuleUseCase {
  constructor(private readonly splitRuleRepository: SplitRuleRepository) {}

  async execute(input: CreateSplitRuleInput): Promise<CreatedSplitRule> {
    const name = input.name.trim();

    if (!input.userId.trim()) {
      throw new Error('User ID is required');
    }

    if (!name) {
      throw new Error('Split rule name is required');
    }

    if (!Number.isInteger(input.priority ?? 0) || (input.priority ?? 0) < 0) {
      throw new Error('Priority must be a non-negative integer');
    }

    if (input.type === 'FIXED') {
      if (
        input.fixedAmountKobo === undefined ||
        input.fixedAmountKobo <= 0n ||
        input.percentage !== undefined
      ) {
        throw new Error('A fixed rule requires a positive fixed amount only');
      }
    } else if (input.type === 'PERCENTAGE') {
      const percentage = Number(input.percentage);

      if (
        input.percentage === undefined ||
        !Number.isFinite(percentage) ||
        percentage <= 0 ||
        percentage > 100 ||
        input.fixedAmountKobo !== undefined
      ) {
        throw new Error(
          'A percentage rule requires a percentage greater than 0 and at most 100',
        );
      }
    } else {
      throw new Error('Invalid split rule type');
    }

    if (input.destinationType === 'WALLET') {
      if (!input.walletId?.trim() || input.beneficiaryId !== undefined) {
        throw new Error('A wallet destination requires a wallet ID only');
      }
    } else if (input.destinationType === 'BENEFICIARY') {
      if (!input.beneficiaryId?.trim() || input.walletId !== undefined) {
        throw new Error(
          'A beneficiary destination requires a beneficiary ID only',
        );
      }
    } else {
      throw new Error('Invalid split destination type');
    }

    return this.splitRuleRepository.create({
      ...input,
      name,
      priority: input.priority ?? 0,
    });
  }
}
