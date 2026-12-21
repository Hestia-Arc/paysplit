import { Injectable } from '@nestjs/common';
import type {
  IncomingPaymentVerification,
  VerifyIncomingPaymentInput,
  VerifiedIncomingPayment,
} from '../../../application/ports/incoming-payment-verification.port';

interface FlutterwaveVerificationResponse {
  status: string;
  data?: {
    id: number | string;
    tx_ref: string;
    amount: number | string;
    currency: string;
    status: string;
  };
}

@Injectable()
export class FlutterwaveIncomingPaymentVerificationAdapter implements IncomingPaymentVerification {
  private readonly secretKey: string;

  constructor() {
    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;

    if (!secretKey) {
      throw new Error('FLUTTERWAVE_SECRET_KEY is not configured');
    }

    this.secretKey = secretKey;
  }

  async verify(
    input: VerifyIncomingPaymentInput,
  ): Promise<VerifiedIncomingPayment> {
    if (!/^\d+$/.test(input.providerTransactionId)) {
      throw new Error('Invalid Flutterwave transaction ID');
    }

    const response = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(input.providerTransactionId)}/verify`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      throw new Error(
        `Flutterwave verification request failed with status ${response.status}`,
      );
    }

    const result = (await response.json()) as FlutterwaveVerificationResponse;

    if (
      result.status !== 'success' ||
      !result.data ||
      !result.data.tx_ref ||
      result.data.amount === undefined ||
      !result.data.currency ||
      !result.data.status
    ) {
      throw new Error('Invalid Flutterwave verification response');
    }

    return {
      providerTransactionId: String(result.data.id),
      providerRequestReference: result.data.tx_ref,
      status: result.data.status,
      amount: String(result.data.amount),
      currency: result.data.currency,
    };
  }
}
