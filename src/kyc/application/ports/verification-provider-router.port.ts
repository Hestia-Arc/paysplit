import { VerificationProvider } from './verification-provider.port';

export interface VerificationProviderRouter {
  forCountry(countryCode: string): VerificationProvider;
}
