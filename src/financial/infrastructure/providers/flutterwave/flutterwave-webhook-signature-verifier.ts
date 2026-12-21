import { Injectable } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

@Injectable()
export class FlutterwaveWebhookSignatureVerifier {
  private readonly secretHash: string;

  constructor() {
    const secretHash = process.env.FLUTTERWAVE_SECRET_HASH;

    if (!secretHash) {
      throw new Error('FLUTTERWAVE_SECRET_HASH is not configured');
    }

    this.secretHash = secretHash;
  }

  verify(signatureHeader?: string): boolean {
    if (!signatureHeader) {
      return false;
    }

    const received = Buffer.from(signatureHeader, 'utf8');
    const expected = Buffer.from(this.secretHash, 'utf8');

    if (received.length !== expected.length) {
      return false;
    }

    return timingSafeEqual(expected, received);
  }
}
