import { createHmac } from 'node:crypto';
import { PaystackWebhookSignatureVerifier } from './paystack-webhook-signature-verifier';

describe('PaystackWebhookSignatureVerifier', () => {
  const secret = 'whsec_test_secret';
  const rawBody = Buffer.from(
    '{"event":"dedicatedaccount.assign.success","data":{}}',
  );

  let verifier: PaystackWebhookSignatureVerifier;

  function createSignature(timestamp: number): string {
    const signature = createHmac('sha512', secret)
      .update(Buffer.concat([Buffer.from(`${timestamp}.`, 'ascii'), rawBody]))
      .digest('hex');

    return `t=${timestamp},v1=whk_test:${signature}`;
  }

  beforeEach(() => {
    process.env.PAYSTACK_WEBHOOK_SECRET = secret;
    verifier = new PaystackWebhookSignatureVerifier();
  });

  afterAll(() => {
    delete process.env.PAYSTACK_WEBHOOK_SECRET;
  });

  it('accepts a valid signature', () => {
    const timestamp = Math.floor(Date.now() / 1000);
    const header = createSignature(timestamp);

    expect(verifier.verify(rawBody, header)).toBe(true);
  });

  it('rejects an invalid signature', () => {
    const timestamp = Math.floor(Date.now() / 1000);
    const header = `t=${timestamp},v1=whk_test:${'a'.repeat(128)}`;

    expect(verifier.verify(rawBody, header)).toBe(false);
  });

  it('rejects an expired timestamp', () => {
    const timestamp = Math.floor(Date.now() / 1000) - 600;
    const header = createSignature(timestamp);

    expect(verifier.verify(rawBody, header)).toBe(false);
  });

  it('rejects a missing signature header', () => {
    expect(verifier.verify(rawBody, undefined)).toBe(false);
  });

  it('rejects a malformed signature header', () => {
    expect(verifier.verify(rawBody, 'invalid-header')).toBe(false);
  });
});
