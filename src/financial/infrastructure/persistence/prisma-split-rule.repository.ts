import { Injectable, Inject } from '@nestjs/common';

import { PRISMA_SERVICE } from '../../../database/database.tokens';
import type { PrismaService } from '../../../database/prisma.service';

import type {
  CreateSplitRuleInput,
  SplitRuleRepository,
} from '../../application/ports/split-rule-repository.port';

import { Prisma } from '../../../generated/prisma/client';
import { CreatedSplitRule } from 'src/financial/domain/models/split-rule';

@Injectable()
export class PrismaSplitRuleRepository implements SplitRuleRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async create(input: CreateSplitRuleInput): Promise<CreatedSplitRule> {
    const rule = await this.prisma.splitRule.create({
      data: {
        userId: input.userId,
        name: input.name,
        type: input.type,
        destinationType: input.destinationType,
        walletId: input.walletId,
        beneficiaryId: input.beneficiaryId,
        fixedAmountKobo: input.fixedAmountKobo,
        percentage:
          input.percentage !== undefined
            ? new Prisma.Decimal(input.percentage)
            : undefined,
        priority: input.priority ?? 0,
      },
    });

    return {
      id: rule.id,
      userId: rule.userId,
      name: rule.name,
      type: rule.type,
      destinationType: rule.destinationType,
      walletId: rule.walletId,
      beneficiaryId: rule.beneficiaryId,
      fixedAmountKobo: rule.fixedAmountKobo,
      percentage: rule.percentage?.toString() ?? null,
      priority: rule.priority,
      isActive: rule.isActive,
      createdAt: rule.createdAt,
    };
  }

  async findActiveByUserId(userId: string): Promise<CreatedSplitRule[]> {
    const rules = await this.prisma.splitRule.findMany({
      where: {
        userId,
        isActive: true,
      },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    });

    return rules.map((rule) => ({
      id: rule.id,
      userId: rule.userId,
      name: rule.name,
      type: rule.type,
      destinationType: rule.destinationType,
      walletId: rule.walletId,
      beneficiaryId: rule.beneficiaryId,
      fixedAmountKobo: rule.fixedAmountKobo,
      percentage: rule.percentage?.toString() ?? null,
      priority: rule.priority,
      isActive: rule.isActive,
      createdAt: rule.createdAt,
    }));
  }
}
