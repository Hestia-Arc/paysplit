export type SplitRuleType = 'FIXED' | 'PERCENTAGE';

export type SplitDestinationType = 'WALLET' | 'BENEFICIARY';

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
  createdAt: Date;
}
