import { Injectable } from '@nestjs/common';

import type {
  CreateIncomeAccountInput,
  IncomeAccountProvider,
  IncomeAccountProvisioningResult,
} from '../../../application/ports/income-account-provider.port';

import type {
  PaystackApiResponse,
  PaystackCreateCustomerData,
  PaystackCreateCustomerRequest,
  PaystackAssignDedicatedAccountRequest,
} from './paystack.types';

@Injectable()
export class PaystackIncomeAccountAdapter implements IncomeAccountProvider {
  readonly providerName = 'PAYSTACK';

  private readonly secretKey: string;
  private readonly baseUrl: string;
  private readonly preferredBank: string;

  constructor() {
    const secretKey = process.env.PAYSTACK_SECRET_KEY;

    if (!secretKey) {
      throw new Error('PAYSTACK_SECRET_KEY is not configured');
    }

    this.secretKey = secretKey;
    this.baseUrl = (
      process.env.PAYSTACK_BASE_URL ?? 'https://api.paystack.co'
    ).replace(/\/+$/, '');

    this.preferredBank = process.env.PAYSTACK_PREFERRED_BANK ?? 'test-bank';
  }

  async createIncomeAccount(
    input: CreateIncomeAccountInput,
    onProgress: (providerReference: string) => Promise<void>,
  ): Promise<IncomeAccountProvisioningResult> {
    this.validateCurrency(input.currency);

    const requestBody: PaystackCreateCustomerRequest = {
      email: input.email,
      first_name: input.firstName,
      last_name: input.lastName,
      phone: input.phone,
    };

    const response = await this.post<PaystackCreateCustomerData>(
      '/customer',
      requestBody,
    );

    if (!response.data?.customer_code) {
      throw new Error('Paystack customer creation returned no customer code');
    }

    const providerReference = response.data.customer_code;

    // Persist the customer reference before attempting account assignment.
    await onProgress(providerReference);

    await this.assignDedicatedAccount(providerReference);

    return {
      providerReference,
      accountNumber: null,
      accountName: null,
      bankName: null,
      status: 'PENDING',
    };
  }

  async retryIncomeAccount(
    input: CreateIncomeAccountInput,
    providerReference: string | null,
    onProgress: (providerReference: string) => Promise<void>,
  ): Promise<IncomeAccountProvisioningResult> {
    this.validateCurrency(input.currency);

    if (!providerReference) {
      return this.createIncomeAccount(input, onProgress);
    }

    await this.assignDedicatedAccount(providerReference);

    return {
      providerReference,
      accountNumber: null,
      accountName: null,
      bankName: null,
      status: 'PENDING',
    };
  }

  private async assignDedicatedAccount(
    providerReference: string,
  ): Promise<void> {
    const requestBody: PaystackAssignDedicatedAccountRequest = {
      customer: providerReference,
      preferred_bank: this.preferredBank,
    };

    await this.post('/dedicated_account', requestBody);
  }

  private validateCurrency(currency: string): void {
    if (currency !== 'NGN') {
      throw new Error(
        `Paystack income accounts do not support currency: ${currency}`,
      );
    }
  }

  private async post<T = unknown>(
    endpoint: string,
    body: object,
  ): Promise<PaystackApiResponse<T>> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    let result: unknown;

    try {
      result = await response.json();
    } catch {
      throw new Error('Paystack returned an invalid JSON response');
    }

    if (
      !response.ok ||
      typeof result !== 'object' ||
      result === null ||
      !('status' in result) ||
      result.status !== true
    ) {
      const message =
        typeof result === 'object' &&
        result !== null &&
        'message' in result &&
        typeof result.message === 'string'
          ? result.message
          : 'Unknown Paystack API error';

      throw new Error(`Paystack request failed: ${message}`);
    }

    return result as PaystackApiResponse<T>;
  }
}
