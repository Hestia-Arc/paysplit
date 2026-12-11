import { IdentityProvider } from '../ports/identity-provider.port';

export class RequestPasswordResetUseCase {
  constructor(private readonly identityProvider: IdentityProvider) {}

  async execute(email: string): Promise<void> {
    await this.identityProvider.requestPasswordReset(email);
  }
}
