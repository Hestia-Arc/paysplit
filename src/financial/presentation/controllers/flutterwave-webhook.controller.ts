import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';

import { ProcessIncomingPaymentUseCase } from '../../application/use-cases/process-incoming-payment.use-case';
import { FlutterwaveWebhookSignatureVerifier } from '../../infrastructure/providers/flutterwave/flutterwave-webhook-signature-verifier';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getTransactionId(value: unknown): string | null {
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return BigInt(value) > 0n ? value : null;
  }

  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return String(value);
  }

  return null;
}

@Controller('webhooks/flutterwave')
export class FlutterwaveWebhookController {
  constructor(
    private readonly signatureVerifier: FlutterwaveWebhookSignatureVerifier,
    private readonly processIncomingPayment: ProcessIncomingPaymentUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(
    @Headers('verif-hash') signature: string | undefined,
    @Body() body: unknown,
  ) {
    if (!this.signatureVerifier.verify(signature)) {
      throw new UnauthorizedException('Invalid Flutterwave webhook signature');
    }

    // Acknowledge valid events that this endpoint does not process.
    if (!isRecord(body) || body.event !== 'charge.completed') {
      return { received: true };
    }

    if (!isRecord(body.data)) {
      throw new BadRequestException(
        'Invalid Flutterwave charge.completed payload',
      );
    }

    const transactionId = getTransactionId(body.data.id);

    if (!transactionId) {
      throw new BadRequestException('Invalid Flutterwave transaction ID');
    }

    await this.processIncomingPayment.execute(transactionId);

    return { received: true };
  }
}
