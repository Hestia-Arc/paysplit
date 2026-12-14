import { createHmac } from 'node:crypto';
import { KycStatus } from '../../domain/enums/kyc-status.enum';
import { DojahVerificationAdapter } from './dojah-verification.adapter';

describe('DojahVerificationAdapter', () => {
  const appId = 'test-app-id';
  const publicKey = 'test-public-key';
  const widgetId = 'test-widget-id';
  const webhookSecret = 'test-webhook-secret';

  const envKeys = [
    'DOJAH_APP_ID',
    'DOJAH_PUBLIC_KEY',
    'DOJAH_WIDGET_ID',
    'DOJAH_WEBHOOK_SECRET',
  ] as const;

  const originalEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]]),
  );

  function configureEnvironment(secret?: string): void {
    process.env.DOJAH_APP_ID = appId;
    process.env.DOJAH_PUBLIC_KEY = publicKey;
    process.env.DOJAH_WIDGET_ID = widgetId;

    if (secret) {
      process.env.DOJAH_WEBHOOK_SECRET = secret;
    } else {
      delete process.env.DOJAH_WEBHOOK_SECRET;
    }
  }

  function createSignedInput(payload: string, secret = webhookSecret) {
    const signature = createHmac('sha256', secret)
      .update(Buffer.from(payload))
      .digest('hex');

    return {
      rawBody: Buffer.from(payload),
      headers: {
        'x-dojah-signature': signature,
      },
    };
  }

  function createPayload(
    verificationStatus: string,
    extra: Record<string, unknown> = {},
  ): string {
    return JSON.stringify({
      reference_id: 'paysplit-test-reference-123',
      verification_status: verificationStatus,
      ...extra,
    });
  }

  beforeEach(() => {
    configureEnvironment(webhookSecret);
  });

  afterAll(() => {
    for (const key of envKeys) {
      const originalValue = originalEnv[key];

      if (originalValue === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalValue;
      }
    }
  });

  describe('configuration', () => {
    it('should fail when required widget configuration is missing', () => {
      delete process.env.DOJAH_APP_ID;

      expect(() => new DojahVerificationAdapter()).toThrow(
        'Dojah widget configuration is incomplete',
      );
    });

    it('should allow initialization without a webhook secret', () => {
      configureEnvironment();

      expect(() => new DojahVerificationAdapter()).not.toThrow();
    });
  });

  describe('verifyWebhook', () => {
    it('should accept a valid signature and process an ongoing event', async () => {
      const adapter = new DojahVerificationAdapter();
      const payload = createPayload('Ongoing');

      const result = await adapter.verifyWebhook(createSignedInput(payload));

      expect(result).toMatchObject({
        providerReference: 'paysplit-test-reference-123',
        status: KycStatus.PENDING,
      });
      expect(result.eventId).toHaveLength(64);
      expect(result.reviewedAt).toBeUndefined();
    });

    it('should reject an invalid signature', async () => {
      const adapter = new DojahVerificationAdapter();
      const input = createSignedInput(createPayload('Ongoing'));

      input.headers['x-dojah-signature'] = 'a'.repeat(64);

      await expect(adapter.verifyWebhook(input)).rejects.toThrow(
        'Invalid Dojah webhook signature',
      );
    });

    it('should reject a missing signature', async () => {
      const adapter = new DojahVerificationAdapter();

      await expect(
        adapter.verifyWebhook({
          rawBody: Buffer.from(createPayload('Ongoing')),
          headers: {},
        }),
      ).rejects.toThrow('Invalid Dojah webhook signature');
    });

    it('should reject a webhook when the secret is not configured', async () => {
      configureEnvironment();

      const adapter = new DojahVerificationAdapter();
      const input = createSignedInput(createPayload('Ongoing'));

      await expect(adapter.verifyWebhook(input)).rejects.toThrow(
        'Dojah webhook secret is not configured',
      );
    });

    it('should reject malformed JSON', async () => {
      const adapter = new DojahVerificationAdapter();
      const input = createSignedInput('{invalid-json');

      await expect(adapter.verifyWebhook(input)).rejects.toThrow();
    });

    it('should reject payloads without a provider reference', async () => {
      const adapter = new DojahVerificationAdapter();
      const payload = JSON.stringify({
        verification_status: 'Ongoing',
      });

      await expect(
        adapter.verifyWebhook(createSignedInput(payload)),
      ).rejects.toThrow('Dojah webhook is missing required fields');
    });

    it('should reject payloads without a verification status', async () => {
      const adapter = new DojahVerificationAdapter();
      const payload = JSON.stringify({
        reference_id: 'paysplit-test-reference-123',
      });

      await expect(
        adapter.verifyWebhook(createSignedInput(payload)),
      ).rejects.toThrow('Dojah webhook is missing required fields');
    });

    it('should reject unknown verification statuses', async () => {
      const adapter = new DojahVerificationAdapter();
      const payload = createPayload('SomethingUnexpected');

      await expect(
        adapter.verifyWebhook(createSignedInput(payload)),
      ).rejects.toThrow('Unknown Dojah verification status');
    });

    it.each(['Ongoing', 'Pending', 'Abandoned'])(
      'should map %s to PENDING',
      async (verificationStatus) => {
        const adapter = new DojahVerificationAdapter();
        const payload = createPayload(verificationStatus);

        const result = await adapter.verifyWebhook(createSignedInput(payload));

        expect(result.status).toBe(KycStatus.PENDING);
        expect(result.reviewedAt).toBeUndefined();
      },
    );

    it.each(['Completed', 'Failed'])(
      'should conservatively map %s to IN_REVIEW',
      async (verificationStatus) => {
        const adapter = new DojahVerificationAdapter();
        const payload = createPayload(verificationStatus, {
          status: true,
        });

        const result = await adapter.verifyWebhook(createSignedInput(payload));

        expect(result.status).toBe(KycStatus.IN_REVIEW);
        expect(result.reviewedAt).toBeUndefined();
      },
    );

    it('should generate the same event ID for identical payloads', async () => {
      const adapter = new DojahVerificationAdapter();
      const payload = createPayload('Ongoing');

      const first = await adapter.verifyWebhook(createSignedInput(payload));

      const second = await adapter.verifyWebhook(createSignedInput(payload));

      expect(first.eventId).toBe(second.eventId);
    });

    it('should generate different event IDs for different payloads', async () => {
      const adapter = new DojahVerificationAdapter();

      const first = await adapter.verifyWebhook(
        createSignedInput(createPayload('Ongoing')),
      );

      const second = await adapter.verifyWebhook(
        createSignedInput(createPayload('Pending')),
      );

      expect(first.eventId).not.toBe(second.eventId);
    });
  });
});
