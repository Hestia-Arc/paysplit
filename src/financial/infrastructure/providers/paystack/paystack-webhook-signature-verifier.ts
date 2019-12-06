import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNATURE_TOLERANCE_SECONDS = 300;

@Injectable()
export class PaystackWebhookSignatureVerifier {
  private readonly webhookSecret: string;

  constructor() {
    const secret = process.env.PAYSTACK_WEBHOOK_SECRET;

    if (!secret) {
      throw new Error('PAYSTACK_WEBHOOK_SECRET is not configured');
    }

    this.webhookSecret = secret;
  }

  verify(rawBody: Buffer, signatureHeader?: string): boolean {
    if (!signatureHeader) return false;

    const parts = signatureHeader.split(',');
    let timestamp: number | null = null;
    const signatures: string[] = [];

    for (const part of parts) {
      const [key, ...valueParts] = part.trim().split('=');
      const value = valueParts.join('=');

      if (key === 't') {
        if (timestamp !== null || !/^\d+$/.test(value)) {
          return false;
        }

        timestamp = Number(value);
      }

      if (key === 'v1') {
        const separatorIndex = value.indexOf(':');

        if (separatorIndex === -1) continue;

        signatures.push(value.slice(separatorIndex + 1));
      }
    }

    if (timestamp === null || signatures.length === 0) {
      return false;
    }

    const now = Math.floor(Date.now() / 1000);

    if (Math.abs(now - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
      return false;
    }

    const payload = Buffer.concat([
      Buffer.from(`${timestamp}.`, 'ascii'),
      rawBody,
    ]);

    const expectedSignature = createHmac('sha512', this.webhookSecret)
      .update(payload)
      .digest();

    return signatures.some((signature) => {
      if (!/^[0-9a-f]{128}$/.test(signature)) {
        return false;
      }

      const receivedSignature = Buffer.from(signature, 'hex');

      return (
        receivedSignature.length === expectedSignature.length &&
        timingSafeEqual(expectedSignature, receivedSignature)
      );
    });
  }
}
