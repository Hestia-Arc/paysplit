import type { VerificationProvider } from './verification-provider.port';

export interface RoutedVerificationProvider {
  name: string;
  provider: VerificationProvider;
}

export interface VerificationProviderRouter {
  forCountry(countryCode: string): RoutedVerificationProvider;
}
