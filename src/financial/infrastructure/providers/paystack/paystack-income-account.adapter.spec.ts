import { PaystackIncomeAccountAdapter } from './paystack-income-account.adapter';

describe('PaystackIncomeAccountAdapter', () => {
  let adapter: PaystackIncomeAccountAdapter;

  const originalSecretKey = process.env.PAYSTACK_SECRET_KEY;
  const originalBaseUrl = process.env.PAYSTACK_BASE_URL;
  const originalPreferredBank = process.env.PAYSTACK_PREFERRED_BANK;

  beforeEach(() => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit';
    process.env.PAYSTACK_BASE_URL = 'https://api.paystack.co';
    process.env.PAYSTACK_PREFERRED_BANK = 'test-bank';

    adapter = new PaystackIncomeAccountAdapter();
  });

  afterEach(() => {
    jest.restoreAllMocks();

    if (originalSecretKey === undefined) {
      delete process.env.PAYSTACK_SECRET_KEY;
    } else {
      process.env.PAYSTACK_SECRET_KEY = originalSecretKey;
    }

    if (originalBaseUrl === undefined) {
      delete process.env.PAYSTACK_BASE_URL;
    } else {
      process.env.PAYSTACK_BASE_URL = originalBaseUrl;
    }

    if (originalPreferredBank === undefined) {
      delete process.env.PAYSTACK_PREFERRED_BANK;
    } else {
      process.env.PAYSTACK_PREFERRED_BANK = originalPreferredBank;
    }
  });

  describe('createCustomer', () => {
    it('should create a Paystack customer and request a dedicated account', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              status: true,
              message: 'Customer created',
              data: { customer_code: 'CUS_test123' },
            }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              status: true,
              message: 'Dedicated account request successful',
              data: {},
            }),
        } as Response);

      const onProgress = jest.fn().mockResolvedValue(undefined);

      const result = await adapter.createIncomeAccount(
        {
          email: 'user@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '08012345678',
          currency: 'NGN',
        },
        onProgress,
      );

      expect(result).toEqual({
        providerReference: 'CUS_test123',
        accountNumber: null,
        accountName: null,
        bankName: null,
        status: 'PENDING',
      });

      expect(onProgress).toHaveBeenCalledWith('CUS_test123');
      expect(fetchMock).toHaveBeenCalledTimes(2);

      fetchMock.mockRestore();
    });

    it('should reject when Paystack does not return a customer code', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            status: true,
            message: 'Customer created',
            data: {},
          }),
          { status: 200 },
        ),
      );

      await expect(
        adapter.createIncomeAccount(
          {
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '08012345678',
            currency: 'NGN',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow('Paystack customer creation returned no customer code');
    });

    it('should reject unsupported currencies', async () => {
      await expect(
        adapter.createIncomeAccount(
          {
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '08012345678',
            currency: 'USD',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow(
        'Paystack income accounts do not support currency: USD',
      );
    });
  });

  describe('assignDedicatedAccount', () => {
    it('should request a dedicated NGN account', async () => {
      const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            status: true,
            message: 'Dedicated account assignment in progress',
          }),
          { status: 200 },
        ),
      );

      await expect(
        adapter.assignDedicatedAccount('CUS_test123', 'NGN'),
      ).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.paystack.co/dedicated_account',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            customer: 'CUS_test123',
            preferred_bank: 'test-bank',
          }),
        }),
      );
    });

    it('should reject unsupported currencies', async () => {
      await expect(
        adapter.createIncomeAccount(
          {
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '08012345678',
            currency: 'USD',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow(
        'Paystack income accounts do not support currency: USD',
      );
    });
  });

  describe('API error handling', () => {
    it('should reject unsuccessful Paystack responses', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            status: false,
            message: 'Invalid API credentials',
          }),
          { status: 401 },
        ),
      );

      await expect(
        adapter.createIncomeAccount(
          {
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '08012345678',
            currency: 'NGN',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow('Paystack request failed: Invalid API credentials');
    });

    it('should reject malformed JSON responses', async () => {
      jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response('invalid-json', { status: 200 }));

      await expect(
        adapter.createIncomeAccount(
          {
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '08012345678',
            currency: 'NGN',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow('Paystack returned an invalid JSON response');
    });

    it('should reject when the network request fails', async () => {
      jest
        .spyOn(globalThis, 'fetch')
        .mockRejectedValue(new Error('Network unavailable'));

      await expect(
        adapter.createIncomeAccount(
          {
            email: 'user@example.com',
            firstName: 'John',
            lastName: 'Doe',
            phone: '08012345678',
            currency: 'NGN',
          },
          jest.fn().mockResolvedValue(undefined),
        ),
      ).rejects.toThrow();
    });
  });

  describe('retryIncomeAccount', () => {
    it('should reuse the existing customer reference without creating another customer', async () => {
      const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            status: true,
            message: 'Dedicated account request successful',
            data: {},
          }),
      } as Response);

      const onProgress = jest.fn().mockResolvedValue(undefined);

      const result = await adapter.retryIncomeAccount(
        {
          email: 'user@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '08012345678',
          currency: 'NGN',
        },
        'CUS_existing123',
        onProgress,
      );

      expect(result.providerReference).toBe('CUS_existing123');
      expect(result.status).toBe('PENDING');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const requestBody: { customer: string } = JSON.parse(
        fetchMock.mock.calls[0][1]?.body as string,
      ) as { customer: string };

      expect(requestBody.customer).toBe('CUS_existing123');

      expect(onProgress).not.toHaveBeenCalled();

      fetchMock.mockRestore();
    });
  });
});
