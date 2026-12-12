export class UnsupportedKycCountryError extends Error {
  constructor(countryCode: string) {
    super(`KYC verification is not supported for country: ${countryCode}`);
    this.name = 'UnsupportedKycCountryError';
  }
}
