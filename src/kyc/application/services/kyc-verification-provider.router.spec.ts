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
    expect(router.forCountry('NG')).toEqual({
      name: 'dojah',
      provider: dojahProvider,
    });
  });

  it('normalizes country codes before routing', () => {
    expect(router.forCountry(' ng ')).toEqual({
      name: 'dojah',
      provider: dojahProvider,
    });
  });

  it('rejects unsupported countries', () => {
    expect(() => router.forCountry('US')).toThrow(UnsupportedKycCountryError);
  });
});
