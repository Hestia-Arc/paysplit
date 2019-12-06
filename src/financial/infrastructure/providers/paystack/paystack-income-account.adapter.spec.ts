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
    it('should create a Paystack customer and return the customer code', async () => {
      const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({
            status: true,
            message: 'Customer created',
            data: {
              customer_code: 'CUS_test123',
            },
          }),
          { status: 200 },
        ),
      );

      const result = await adapter.createCustomer({
        email: 'user@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '08012345678',
      });

      expect(result).toEqual({
        providerReference: 'CUS_test123',
      });

      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.paystack.co/customer',
        expect.objectContaining({
          method: 'POST',
          headers: {
            Authorization: 'Bearer sk_test_unit',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: 'user@example.com',
            first_name: 'John',
            last_name: 'Doe',
            phone: '08012345678',
          }),
        }),
      );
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
        adapter.createCustomer({
          email: 'user@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '08012345678',
        }),
      ).rejects.toThrow('Paystack customer creation returned no customer code');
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
      const fetchMock = jest.spyOn(globalThis, 'fetch');

      await expect(
        adapter.assignDedicatedAccount('CUS_test123', 'USD'),
      ).rejects.toThrow(
        'Paystack income accounts do not support currency: USD',
      );

      expect(fetchMock).not.toHaveBeenCalled();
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
        adapter.createCustomer({
          email: 'user@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '08012345678',
        }),
      ).rejects.toThrow('Paystack request failed: Invalid API credentials');
    });

    it('should reject malformed JSON responses', async () => {
      jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response('invalid-json', { status: 200 }));

      await expect(
        adapter.createCustomer({
          email: 'user@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '08012345678',
        }),
      ).rejects.toThrow('Paystack returned an invalid JSON response');
    });

    it('should reject when the network request fails', async () => {
      jest
        .spyOn(globalThis, 'fetch')
        .mockRejectedValue(new Error('Network unavailable'));

      await expect(
        adapter.createCustomer({
          email: 'user@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: '08012345678',
        }),
      ).rejects.toThrow('Network unavailable');
    });
  });
});
