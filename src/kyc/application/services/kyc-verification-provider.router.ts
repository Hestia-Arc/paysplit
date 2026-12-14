import { Inject, Injectable } from '@nestjs/common';

import { VERIFICATION_PROVIDER } from '../ports/kyc.tokens';

import type { VerificationProvider } from '../ports/verification-provider.port';
import type { VerificationProviderRouter } from '../ports/verification-provider-router.port';

import { UnsupportedKycCountryError } from '../errors/unsupported-kyc-country.error';

@Injectable()
export class KycVerificationProviderRouter implements VerificationProviderRouter {
  constructor(
    @Inject(VERIFICATION_PROVIDER)
    private readonly dojahProvider: VerificationProvider,
  ) {}

  forCountry(countryCode: string) {
    const normalizedCountryCode = countryCode.trim().toUpperCase();

    if (normalizedCountryCode === 'NG') {
      return {
        name: 'dojah',
        provider: this.dojahProvider,
      };
    }

    throw new UnsupportedKycCountryError(normalizedCountryCode);
  }
}
