import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';

import { ProcessIncomeAccountAssignmentUseCase } from '../../application/use-cases/process-income-account-assignment.use-case';
import { PaystackWebhookSignatureVerifier } from '../../infrastructure/providers/paystack/paystack-webhook-signature-verifier';

type PaystackAssignmentEvent =
  | {
      event: 'dedicatedaccount.assign.success';
      data: {
        customer: {
          customer_code: string;
        };
        dedicated_account: {
          account_number: string;
          account_name: string;
          bank: {
            name: string;
          };
        };
      };
    }
  | {
      event: 'dedicatedaccount.assign.failed';
      data: {
        customer: {
          customer_code: string;
        };
        dedicated_account: null;
      };
    };

function isAssignmentEvent(value: unknown): value is PaystackAssignmentEvent {
  if (typeof value !== 'object' || value === null) return false;

  const event = value as Record<string, unknown>;

  if (
    event.event !== 'dedicatedaccount.assign.success' &&
    event.event !== 'dedicatedaccount.assign.failed'
  ) {
    return false;
  }

  if (typeof event.data !== 'object' || event.data === null) return false;

  const data = event.data as Record<string, unknown>;

  if (typeof data.customer !== 'object' || data.customer === null) {
    return false;
  }

  const customer = data.customer as Record<string, unknown>;

  if (typeof customer.customer_code !== 'string') return false;

  if (event.event === 'dedicatedaccount.assign.failed') {
    return data.dedicated_account === null;
  }

  if (
    typeof data.dedicated_account !== 'object' ||
    data.dedicated_account === null
  ) {
    return false;
  }

  const account = data.dedicated_account as Record<string, unknown>;

  if (
    typeof account.account_number !== 'string' ||
    typeof account.account_name !== 'string' ||
    typeof account.bank !== 'object' ||
    account.bank === null
  ) {
    return false;
  }

  return typeof (account.bank as Record<string, unknown>).name === 'string';
}

@Controller('webhooks/paystack')
export class PaystackWebhookController {
  constructor(
    private readonly signatureVerifier: PaystackWebhookSignatureVerifier,
    private readonly processAssignment: ProcessIncomeAccountAssignmentUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(
    @Req() request: RawBodyRequest<Request>,
    @Headers('paystack-signature') signature: string | undefined,
    @Body() body: unknown,
  ) {
    if (
      !request.rawBody ||
      !this.signatureVerifier.verify(request.rawBody, signature)
    ) {
      throw new UnauthorizedException('Invalid Paystack webhook signature');
    }

    // Ignore valid Paystack events that this endpoint does not handle.
    if (
      typeof body !== 'object' ||
      body === null ||
      !('event' in body) ||
      (body.event !== 'dedicatedaccount.assign.success' &&
        body.event !== 'dedicatedaccount.assign.failed')
    ) {
      return { received: true };
    }

    if (!isAssignmentEvent(body)) {
      throw new BadRequestException('Invalid Paystack assignment payload');
    }

    const customerCode = body.data.customer.customer_code;

    if (body.event === 'dedicatedaccount.assign.success') {
      const account = body.data.dedicated_account;

      await this.processAssignment.execute({
        provider: 'PAYSTACK',
        providerReference: customerCode,
        status: 'ACTIVE',
        accountNumber: account.account_number,
        accountName: account.account_name,
        bankName: account.bank.name,
      });
    } else {
      await this.processAssignment.execute({
        provider: 'PAYSTACK',
        providerReference: customerCode,
        status: 'FAILED',
      });
    }

    return { received: true };
  }
}
