import { CreatedSplitRule } from 'src/financial/domain/models/split-rule';
import type { SplitRuleRepository } from '../ports/split-rule-repository.port';

export class GetActiveSplitRulesUseCase {
  constructor(private readonly splitRuleRepository: SplitRuleRepository) {}

  async execute(userId: string): Promise<CreatedSplitRule[]> {
    if (!userId.trim()) {
      throw new Error('User ID is required');
    }

    return this.splitRuleRepository.findActiveByUserId(userId);
  }
}
