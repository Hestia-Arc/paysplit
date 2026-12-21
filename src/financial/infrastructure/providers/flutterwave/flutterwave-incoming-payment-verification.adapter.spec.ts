import { FlutterwaveIncomingPaymentVerificationAdapter } from './flutterwave-incoming-payment-verification.adapter';

describe('FlutterwaveIncomingPaymentVerificationAdapter', () => {
  let adapter: FlutterwaveIncomingPaymentVerificationAdapter;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    process.env.FLUTTERWAVE_SECRET_KEY = 'test-secret-key';
    adapter = new FlutterwaveIncomingPaymentVerificationAdapter();
    fetchSpy = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    delete process.env.FLUTTERWAVE_SECRET_KEY;
  });

  it('should verify a successful transaction', async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: {
            id: 12345,
            tx_ref: 'paysplit-request-123',
            amount: 5000,
            currency: 'NGN',
            status: 'successful',
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      adapter.verify({ providerTransactionId: '12345' }),
    ).resolves.toEqual({
      providerTransactionId: '12345',
      providerRequestReference: 'paysplit-request-123',
      status: 'successful',
      amount: '5000',
      currency: 'NGN',
    });
  });

  it('should reject an invalid transaction ID', async () => {
    await expect(
      adapter.verify({ providerTransactionId: 'invalid-id' }),
    ).rejects.toThrow('Invalid Flutterwave transaction ID');

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('should reject a failed HTTP response', async () => {
    fetchSpy.mockResolvedValue(new Response('Unauthorized', { status: 401 }));

    await expect(
      adapter.verify({ providerTransactionId: '12345' }),
    ).rejects.toThrow(
      'Flutterwave verification request failed with status 401',
    );
  });

  it('should reject an unsuccessful verification response', async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'error',
          message: 'Transaction not found',
        }),
        { status: 200 },
      ),
    );

    await expect(
      adapter.verify({ providerTransactionId: '12345' }),
    ).rejects.toThrow('Invalid Flutterwave verification response');
  });

  it('should reject a response missing the transaction reference', async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: {
            id: 12345,
            amount: 5000,
            currency: 'NGN',
            status: 'successful',
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      adapter.verify({ providerTransactionId: '12345' }),
    ).rejects.toThrow('Invalid Flutterwave verification response');
  });

  it('should propagate a network error', async () => {
    fetchSpy.mockRejectedValue(new Error('Network unavailable'));

    await expect(
      adapter.verify({ providerTransactionId: '12345' }),
    ).rejects.toThrow('Network unavailable');
  });
});
