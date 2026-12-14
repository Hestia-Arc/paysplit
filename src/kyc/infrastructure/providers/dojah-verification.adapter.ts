import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';

import { KycStatus } from '../../domain/enums/kyc-status.enum';

import type {
  StartKycInput,
  VerificationProvider,
  VerificationSession,
  VerificationStatusResult,
  VerificationWebhookInput,
  VerificationWebhookEvent,
} from '../../application/ports/verification-provider.port';

interface DojahWebhookPayload {
  reference_id?: string;
  verification_status?: string;
  status?: boolean;
}

@Injectable()
export class DojahVerificationAdapter implements VerificationProvider {
  private readonly appId: string;
  private readonly publicKey: string;
  private readonly widgetId: string;
  private readonly webhookSecret: string | undefined;

  constructor() {
    const appId = process.env.DOJAH_APP_ID;
    const publicKey = process.env.DOJAH_PUBLIC_KEY;
    const widgetId = process.env.DOJAH_WIDGET_ID;

    if (!appId || !publicKey || !widgetId) {
      throw new Error(
        'Dojah widget configuration is incomplete. Set DOJAH_APP_ID, DOJAH_PUBLIC_KEY, and DOJAH_WIDGET_ID.',
      );
    }

    this.appId = appId;
    this.publicKey = publicKey;
    this.widgetId = widgetId;
    this.webhookSecret = process.env.DOJAH_WEBHOOK_SECRET;
  }

  createVerificationSession(
    input: StartKycInput,
  ): Promise<VerificationSession> {
    return Promise.resolve({
      providerReference: input.providerReference,
      launchConfig: {
        mode: 'embedded',
        scriptUrl: 'https://widget.dojah.io/widget.js',
        publicConfig: {
          app_id: this.appId,
          p_key: this.publicKey,
          type: 'custom',
          config: {
            widget_id: this.widgetId,
          },
          reference_id: input.providerReference,
          metadata: {
            user_id: input.userId,
          },
        },
      },
      status: KycStatus.PENDING,
    });
  }

  getStatus(): Promise<VerificationStatusResult> {
    return Promise.reject(
      new Error(
        'Dojah status lookup is not implemented. Use verified webhooks for status updates.',
      ),
    );
  }

  verifyWebhook(
    input: VerificationWebhookInput,
  ): Promise<VerificationWebhookEvent> {
    try {
      if (!this.webhookSecret) {
        throw new Error('Dojah webhook secret is not configured');
      }

      const signatureHeader = input.headers['x-dojah-signature'];

      const signature = Array.isArray(signatureHeader)
        ? signatureHeader[0]
        : signatureHeader;

      if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) {
        throw new Error('Invalid Dojah webhook signature');
      }

      const expectedSignature = createHmac('sha256', this.webhookSecret)
        .update(input.rawBody)
        .digest();

      const receivedSignature = Buffer.from(signature, 'hex');

      if (!timingSafeEqual(expectedSignature, receivedSignature)) {
        throw new Error('Invalid Dojah webhook signature');
      }

      const payload = JSON.parse(
        input.rawBody.toString('utf8'),
      ) as DojahWebhookPayload;

      const providerReference = payload.reference_id;
      const verificationStatus = payload.verification_status;

      if (!providerReference || !verificationStatus) {
        throw new Error('Dojah webhook is missing required fields');
      }

      let status: KycStatus;

      switch (verificationStatus) {
        case 'Ongoing':
        case 'Pending':
        case 'Abandoned':
          status = KycStatus.PENDING;
          break;

        case 'Completed':
        case 'Failed':
          // Flow completion/failure is not sufficient evidence
          // to approve or reject a person's identity.
          status = KycStatus.IN_REVIEW;
          break;

        default:
          throw new Error('Unknown Dojah verification status');
      }

      return Promise.resolve({
        eventId: createHash('sha256').update(input.rawBody).digest('hex'),
        providerReference,
        status,
      });
    } catch (error) {
      return Promise.reject(
        error instanceof Error
          ? error
          : new Error('Dojah webhook verification failed'),
      );
    }
  }
}
