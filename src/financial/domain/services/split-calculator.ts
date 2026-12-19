import { Money } from '../value-objects/money';
import type { CreatedSplitRule } from '../models/split-rule';

export interface SplitAllocation {
  ruleId: string;
  destinationType: 'WALLET' | 'BENEFICIARY';
  destinationId: string;
  amount: Money;
}

export interface SplitRuleOutcome {
  ruleId: string;
  status: 'ALLOCATED' | 'SKIPPED';
  requestedAmount: Money;
  reason: string | null;
}

export interface SplitCalculationResult {
  incomingAmount: Money;
  totalAllocated: Money;
  remainingAmount: Money;
  allocations: SplitAllocation[];
  outcomes: SplitRuleOutcome[];
}

export class SplitCalculator {
  calculate(
    incomingAmount: Money,
    rules: CreatedSplitRule[],
  ): SplitCalculationResult {
    if (incomingAmount.amountMinor <= 0n) {
      throw new Error('Incoming amount must be positive');
    }

    const sortedRules = [...rules].sort((a, b) => {
      const priorityDifference = a.priority - b.priority;

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      const creationDifference = a.createdAt.getTime() - b.createdAt.getTime();

      if (creationDifference !== 0) {
        return creationDifference;
      }

      return a.id.localeCompare(b.id);
    });

    let remaining = incomingAmount;

    const allocations: SplitAllocation[] = [];
    const outcomes: SplitRuleOutcome[] = [];

    for (const rule of sortedRules) {
      let allocationMinor: bigint;

      if (rule.type === 'FIXED') {
        if (rule.fixedAmountKobo === null) {
          throw new Error('Fixed rule must have a fixed amount');
        }

        allocationMinor = rule.fixedAmountKobo;
      } else {
        if (rule.percentage === null) {
          throw new Error('Percentage rule must have a percentage');
        }

        const percentageBasisPoints = this.toBasisPoints(rule.percentage);

        allocationMinor =
          (incomingAmount.amountMinor * percentageBasisPoints) / 10000n;
      }

      if (allocationMinor <= 0n) {
        throw new Error('Split allocation must be positive');
      }

      const destinationId =
        rule.destinationType === 'WALLET' ? rule.walletId : rule.beneficiaryId;

      if (!destinationId) {
        throw new Error(`Split rule ${rule.id} has no valid destination`);
      }

      const requestedAmount = Money.of(
        allocationMinor,
        incomingAmount.currency,
      );

      if (allocationMinor > remaining.amountMinor) {
        outcomes.push({
          ruleId: rule.id,
          status: 'SKIPPED',
          requestedAmount,
          reason: 'INSUFFICIENT_REMAINING_FUNDS',
        });

        continue;
      }

      allocations.push({
        ruleId: rule.id,
        destinationType: rule.destinationType,
        destinationId,
        amount: requestedAmount,
      });

      outcomes.push({
        ruleId: rule.id,
        status: 'ALLOCATED',
        requestedAmount,
        reason: null,
      });

      remaining = remaining.subtract(requestedAmount);
    }

    const totalAllocated = incomingAmount.subtract(remaining);

    return {
      incomingAmount,
      totalAllocated,
      remainingAmount: remaining,
      allocations,
      outcomes,
    };
  }

  private toBasisPoints(percentage: string): bigint {
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(percentage)) {
      throw new Error('Invalid percentage format');
    }

    const [whole, fraction = ''] = percentage.split('.');
    const basisPoints = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));

    if (basisPoints <= 0n || basisPoints > 10000n) {
      throw new Error('Percentage must be greater than 0 and at most 100');
    }

    return basisPoints;
  }
}
