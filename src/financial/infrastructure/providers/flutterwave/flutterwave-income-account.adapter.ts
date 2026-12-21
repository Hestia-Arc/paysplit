import { Injectable } from '@nestjs/common';

import type {
  CreateIncomeAccountInput,
  IncomeAccountProvider,
  IncomeAccountProvisioningResult,
} from '../../../application/ports/income-account-provider.port';

import type {
  FlutterwaveApiResponse,
  FlutterwaveCreateVirtualAccountRequest,
  FlutterwaveVirtualAccountData,
} from './flutterwave.types';

@Injectable()
export class FlutterwaveIncomeAccountAdapter implements IncomeAccountProvider {
  readonly providerName = 'FLUTTERWAVE';

  private readonly secretKey: string;
  private readonly baseUrl: string;

  constructor() {
    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;

    if (!secretKey) {
      throw new Error('FLUTTERWAVE_SECRET_KEY is not configured');
    }

    this.secretKey = secretKey;
    this.baseUrl = (
      process.env.FLUTTERWAVE_BASE_URL ?? 'https://api.flutterwave.com'
    ).replace(/\/+$/, '');
  }

  async createIncomeAccount(
    input: CreateIncomeAccountInput,
    onProgress: (providerReference: string) => Promise<void>,
  ): Promise<IncomeAccountProvisioningResult> {
    this.validateInput(input);

    const requestBody: FlutterwaveCreateVirtualAccountRequest = {
      email: input.email,
      currency: 'NGN',
      tx_ref: input.providerRequestReference!,
      is_permanent: true,
      firstname: input.firstName,
      lastname: input.lastName,
      phonenumber: input.phone,
      narration: 'PaySplit income collection account',
      ...(input.bvn ? { bvn: input.bvn } : {}),
      ...(input.nin ? { nin: input.nin } : {}),
    };

    const response = await this.post<FlutterwaveVirtualAccountData>(
      '/v3/virtual-account-numbers',
      requestBody,
    );

    const data = response.data;

    if (!data?.flw_ref || !data.account_number || !data.bank_name) {
      throw new Error(
        'Flutterwave virtual account creation returned incomplete account details',
      );
    }

    // Persist the provider reference before returning the account details.
    await onProgress(data.flw_ref);

    return {
      providerReference: data.flw_ref,
      accountNumber: data.account_number,
      accountName: `${input.firstName} ${input.lastName}`,
      bankName: data.bank_name,
      status: 'ACTIVE',
    };
  }

  async retryIncomeAccount(
    input: CreateIncomeAccountInput,
    providerReference: string | null,
    onProgress: (providerReference: string) => Promise<void>,
  ): Promise<IncomeAccountProvisioningResult> {
    if (providerReference) {
      throw new Error(
        'Flutterwave account already has a provider reference. Reconcile the existing account before retrying.',
      );
    }

    return this.createIncomeAccount(input, onProgress);
  }

  private validateInput(input: CreateIncomeAccountInput): void {
    if (input.currency !== 'NGN') {
      throw new Error(
        `Flutterwave income accounts do not support currency: ${input.currency}`,
      );
    }

    const hasBvn = Boolean(input.bvn);
    const hasNin = Boolean(input.nin);

    if (hasBvn === hasNin) {
      throw new Error('Provide exactly one of BVN or NIN for Flutterwave.');
    }

    const identity = input.bvn ?? input.nin;

    if (!identity || !/^\d{11}$/.test(identity)) {
      throw new Error('BVN or NIN must contain exactly 11 digits.');
    }

    if (!input.providerRequestReference) {
      throw new Error('Flutterwave request reference is required.');
    }
  }

  private async post<T = unknown>(
    endpoint: string,
    body: FlutterwaveCreateVirtualAccountRequest,
  ): Promise<FlutterwaveApiResponse<T>> {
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
      throw new Error('Flutterwave returned an invalid JSON response');
    }

    if (
      !response.ok ||
      typeof result !== 'object' ||
      result === null ||
      !('status' in result) ||
      result.status !== 'success'
    ) {
      const message =
        typeof result === 'object' &&
        result !== null &&
        'message' in result &&
        typeof result.message === 'string'
          ? result.message
          : 'Unknown Flutterwave API error';

      throw new Error(`Flutterwave request failed: ${message}`);
    }

    return result as FlutterwaveApiResponse<T>;
  }
}
