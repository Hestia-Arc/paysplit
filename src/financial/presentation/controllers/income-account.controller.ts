import { Controller, Post, UseGuards, Req, Body } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { AuthenticationGuard } from '../../../auth/presentation/guards/authentication.guard';
import type { AuthenticatedRequest } from '../../../auth/presentation/interfaces/authenticated-request.interface';

import { CreateIncomeAccountUseCase } from '../../application/use-cases/create-income-account.use-case';
import { CreateIncomeAccountDto } from '../dto/create-income-account.dto';

@ApiTags('Financial')
@ApiBearerAuth('bearer')
@Controller('financial/income-account')
@UseGuards(AuthenticationGuard)
export class IncomeAccountController {
  constructor(
    private readonly createIncomeAccount: CreateIncomeAccountUseCase,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create an income collection account' })
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateIncomeAccountDto,
  ) {
    return this.createIncomeAccount.execute(request.user.id, body);
  }
}
