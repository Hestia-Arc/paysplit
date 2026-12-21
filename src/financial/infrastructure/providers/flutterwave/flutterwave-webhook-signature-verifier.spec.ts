import { FlutterwaveWebhookSignatureVerifier } from './flutterwave-webhook-signature-verifier';

describe('FlutterwaveWebhookSignatureVerifier', () => {
  const secretHash = 'test-flutterwave-secret-hash';

  let verifier: FlutterwaveWebhookSignatureVerifier;

  beforeEach(() => {
    process.env.FLUTTERWAVE_SECRET_HASH = secretHash;
    verifier = new FlutterwaveWebhookSignatureVerifier();
  });

  afterEach(() => {
    delete process.env.FLUTTERWAVE_SECRET_HASH;
  });

  it('should accept a matching secret hash', () => {
    expect(verifier.verify(secretHash)).toBe(true);
  });

  it('should reject an incorrect secret hash', () => {
    expect(verifier.verify('incorrect-secret-hash')).toBe(false);
  });

  it('should reject a missing signature', () => {
    expect(verifier.verify()).toBe(false);
  });

  it('should reject an empty signature', () => {
    expect(verifier.verify('')).toBe(false);
  });

  it('should reject a signature with a different length', () => {
    expect(verifier.verify('short')).toBe(false);
  });

  it('should require the secret hash configuration', () => {
    delete process.env.FLUTTERWAVE_SECRET_HASH;

    expect(() => new FlutterwaveWebhookSignatureVerifier()).toThrow(
      'FLUTTERWAVE_SECRET_HASH is not configured',
    );
  });
});
