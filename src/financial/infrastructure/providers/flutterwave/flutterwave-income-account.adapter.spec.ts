import { FlutterwaveIncomeAccountAdapter } from './flutterwave-income-account.adapter';

describe('FlutterwaveIncomeAccountAdapter', () => {
  let adapter: FlutterwaveIncomeAccountAdapter;

  const originalSecretKey = process.env.FLUTTERWAVE_SECRET_KEY;
  const originalBaseUrl = process.env.FLUTTERWAVE_BASE_URL;

  const input = {
    email: 'user@example.com',
    firstName: 'John',
    lastName: 'Doe',
    phone: '08012345678',
    currency: 'NGN',
    bvn: '22222223883',
    providerRequestReference: 'paysplit-test-reference-001',
  };

  beforeEach(() => {
    process.env.FLUTTERWAVE_SECRET_KEY = 'FLWSECK_TEST-test';
    process.env.FLUTTERWAVE_BASE_URL = 'https://api.flutterwave.com';

    adapter = new FlutterwaveIncomeAccountAdapter();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    if (originalSecretKey === undefined) {
      delete process.env.FLUTTERWAVE_SECRET_KEY;
    } else {
      process.env.FLUTTERWAVE_SECRET_KEY = originalSecretKey;
    }

    if (originalBaseUrl === undefined) {
      delete process.env.FLUTTERWAVE_BASE_URL;
    } else {
      process.env.FLUTTERWAVE_BASE_URL = originalBaseUrl;
    }
  });

  describe('createIncomeAccount', () => {
    it('should create a permanent virtual account and map the response', async () => {
      const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: 'success',
            message: 'Virtual account created',
            data: {
              flw_ref: 'FLW_test123',
              account_number: '1234567890',
              bank_name: 'Test Bank',
            },
          }),
      } as Response);

      const onProgress = jest.fn().mockResolvedValue(undefined);

      const result = await adapter.createIncomeAccount(input, onProgress);

      expect(result).toEqual({
        providerReference: 'FLW_test123',
        accountNumber: '1234567890',
        accountName: 'John Doe',
        bankName: 'Test Bank',
        status: 'ACTIVE',
      });

      expect(onProgress).toHaveBeenCalledWith('FLW_test123');

      const requestBody: {
        is_permanent: boolean;
        currency: string;
        bvn: string;
        tx_ref: string;
      } = JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as {
        is_permanent: boolean;
        currency: string;
        bvn: string;
        tx_ref: string;
      };

      expect(requestBody.is_permanent).toBe(true);
      expect(requestBody.currency).toBe('NGN');
      expect(requestBody.bvn).toBe(input.bvn);
      expect(requestBody.tx_ref).toBe('paysplit-test-reference-001');

      expect(fetchMock.mock.calls[0][0]).toBe(
        'https://api.flutterwave.com/v3/virtual-account-numbers',
      );

      expect(
        (fetchMock.mock.calls[0][1]?.headers as Record<string, string>)
          .Authorization,
      ).toBe('Bearer FLWSECK_TEST-test');

      fetchMock.mockRestore();
    });

    it('should reject when neither BVN nor NIN is provided', async () => {
      const fetchMock = jest.spyOn(global, 'fetch');

      await expect(
        adapter.createIncomeAccount(
          {
            ...input,
            bvn: undefined,
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow('Provide exactly one of BVN or NIN for Flutterwave.');

      expect(fetchMock).not.toHaveBeenCalled();
      fetchMock.mockRestore();
    });

    it('should reject when both BVN and NIN are provided', async () => {
      const fetchMock = jest.spyOn(global, 'fetch');

      await expect(
        adapter.createIncomeAccount(
          {
            ...input,
            nin: '12345678901',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow('Provide exactly one of BVN or NIN for Flutterwave.');

      expect(fetchMock).not.toHaveBeenCalled();
      fetchMock.mockRestore();
    });

    it('should reject unsupported currencies', async () => {
      const fetchMock = jest.spyOn(global, 'fetch');

      await expect(
        adapter.createIncomeAccount(
          { ...input, currency: 'USD' },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow(
        'Flutterwave income accounts do not support currency: USD',
      );

      expect(fetchMock).not.toHaveBeenCalled();
      fetchMock.mockRestore();
    });

    it('should reject when Flutterwave returns an API error', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: false,
        json: () =>
          Promise.resolve({
            status: 'error',
            message: 'Invalid customer details',
          }),
      } as Response);

      await expect(
        adapter.createIncomeAccount(
          input,
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow('Flutterwave request failed: Invalid customer details');
    });
  });

  describe('retryIncomeAccount', () => {
    it('should refuse to create another account when a provider reference exists', async () => {
      const fetchMock = jest.spyOn(global, 'fetch');

      await expect(
        adapter.retryIncomeAccount(
          input,
          'FLW_existing123',
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow(
        'Flutterwave account already has a provider reference. Reconcile the existing account before retrying.',
      );

      expect(fetchMock).not.toHaveBeenCalled();
      fetchMock.mockRestore();
    });

    it('should create an account when no provider reference exists', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: 'success',
            message: 'Virtual account created',
            data: {
              flw_ref: 'FLW_new123',
              account_number: '1234567890',
              bank_name: 'Test Bank',
            },
          }),
      } as Response);

      const result = await adapter.retryIncomeAccount(
        input,
        null,
        jest.fn().mockResolvedValue(undefined),
      );

      expect(result.providerReference).toBe('FLW_new123');
      expect(result.status).toBe('ACTIVE');
    });
  });
});
