import {
  BadRequestException,
  Controller,
  Post,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
} from '@nestjs/common';

import type { RawBodyRequest } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { StartKycUseCase } from '../application/use-cases/start-kyc.use-case';
import { ProcessKycWebhookUseCase } from '../application/use-cases/process-kyc-webhook.use-case';
import { AuthenticationGuard } from '../../auth/presentation/guards/authentication.guard';
import type { AuthenticatedRequest } from '../../auth/presentation/interfaces/authenticated-request.interface';

@ApiTags('KYC')
@Controller('kyc')
export class KycController {
  constructor(
    private readonly startKycUseCase: StartKycUseCase,
    private readonly processKycWebhookUseCase: ProcessKycWebhookUseCase,
  ) {}

  @Post('start')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthenticationGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Start identity verification',
    description:
      'Creates a KYC verification session for the authenticated user and returns the provider launch configuration.',
  })
  async startVerification(@Req() request: AuthenticatedRequest) {
    const result = await this.startKycUseCase.execute({
      userId: request.user.id,
    });

    return {
      message: 'Identity verification session created successfully',
      verification: {
        id: result.verificationId,
        reference: result.providerReference,
        status: result.status,
      },
      launchConfig: result.launchConfig,
    };
  }

  @Post('webhooks/dojah')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive Dojah KYC webhook',
    description:
      'Receives and verifies a Dojah webhook using its signature before processing the verification event.',
  })
  async handleDojahWebhook(@Req() request: RawBodyRequest<Request>) {
    if (!request.rawBody) {
      throw new InternalServerErrorException(
        'Raw request body is unavailable. Check NestJS rawBody configuration.',
      );
    }

    const result = await this.processKycWebhookUseCase.execute({
      provider: 'dojah',
      webhook: {
        rawBody: request.rawBody,
        headers: request.headers,
      },
    });

    if (result.status === 'not_found') {
      throw new BadRequestException(
        'No KYC verification matches this provider reference.',
      );
    }

    return {
      message: 'Dojah webhook received successfully',
      status: result.status,
    };
  }
}
