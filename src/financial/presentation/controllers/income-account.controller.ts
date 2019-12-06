import { Controller, Post, UseGuards, Req } from '@nestjs/common';

import { AuthenticationGuard } from '../../../auth/presentation/guards/authentication.guard';

import type { AuthenticatedRequest } from '../../../auth/presentation/interfaces/authenticated-request.interface';

import { CreateIncomeAccountUseCase } from '../../application/use-cases/create-income-account.use-case';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Financial')
@ApiBearerAuth('bearer')
@Controller('financial/income-account')
@UseGuards(AuthenticationGuard)
export class IncomeAccountController {
  constructor(
    private readonly createIncomeAccount: CreateIncomeAccountUseCase,
  ) {}

  @Post()
  async create(@Req() request: AuthenticatedRequest) {
    return this.createIncomeAccount.execute(request.user.id);
  }
}
