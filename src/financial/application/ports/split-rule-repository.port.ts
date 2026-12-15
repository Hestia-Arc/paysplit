import type {
  CreatedSplitRule,
  SplitDestinationType,
  SplitRuleType,
} from '../../domain/models/split-rule';

export interface CreateSplitRuleInput {
  userId: string;
  name: string;
  type: SplitRuleType;
  destinationType: SplitDestinationType;
  walletId?: string;
  beneficiaryId?: string;
  fixedAmountKobo?: bigint;
  percentage?: string;
  priority?: number;
}

export interface SplitRuleRepository {
  create(input: CreateSplitRuleInput): Promise<CreatedSplitRule>;
  findActiveByUserId(userId: string): Promise<CreatedSplitRule[]>;
}

export const SPLIT_RULE_REPOSITORY = Symbol('SPLIT_RULE_REPOSITORY');
