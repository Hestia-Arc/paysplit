export class UserIdentity {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly provider: string,
    public readonly providerSubject: string,
  ) {
    if (!id.trim()) {
      throw new Error('Identity ID is required');
    }

    if (!userId.trim()) {
      throw new Error('User ID is required');
    }

    if (!provider.trim()) {
      throw new Error('Identity provider is required');
    }

    if (!providerSubject.trim()) {
      throw new Error('Provider subject is required');
    }
  }
}
