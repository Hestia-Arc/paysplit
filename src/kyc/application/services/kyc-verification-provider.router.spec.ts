import { KycVerificationProviderRouter } from './kyc-verification-provider.router';
import { UnsupportedKycCountryError } from '../errors/unsupported-kyc-country.error';
import { VerificationProvider } from '../ports/verification-provider.port';

describe('KycVerificationProviderRouter', () => {
  let router: KycVerificationProviderRouter;
  let dojahProvider: VerificationProvider;

  beforeEach(() => {
    dojahProvider = {
      createVerificationSession: jest.fn(),
      getStatus: jest.fn(),
      verifyWebhook: jest.fn(),
    };

    router = new KycVerificationProviderRouter(dojahProvider);
  });

  it('returns Dojah for Nigerian users', () => {
    expect(router.forCountry('NG')).toBe(dojahProvider);
  });

  it('normalizes country codes before routing', () => {
    expect(router.forCountry(' ng ')).toBe(dojahProvider);
  });

  it('rejects unsupported countries', () => {
    expect(() => router.forCountry('US')).toThrow(UnsupportedKycCountryError);
  });
});
