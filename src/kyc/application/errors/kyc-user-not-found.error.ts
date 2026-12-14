export class KycUserNotFoundError extends Error {
  constructor(userId: string) {
    super(`User not found: ${userId}`);
    this.name = 'KycUserNotFoundError';
  }
}
