export type SplitRuleType = 'FIXED' | 'PERCENTAGE';

export type SplitDestinationType = 'WALLET' | 'BENEFICIARY';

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

export interface CreatedSplitRule {
  id: string;
  userId: string;
  name: string;
  type: SplitRuleType;
  destinationType: SplitDestinationType;
  walletId: string | null;
  beneficiaryId: string | null;
  fixedAmountKobo: bigint | null;
  percentage: string | null;
  priority: number;
  isActive: boolean;
}

export interface SplitRuleRepository {
  create(input: CreateSplitRuleInput): Promise<CreatedSplitRule>;
  findActiveByUserId(userId: string): Promise<CreatedSplitRule[]>;
}

export const SPLIT_RULE_REPOSITORY = Symbol('SPLIT_RULE_REPOSITORY');
