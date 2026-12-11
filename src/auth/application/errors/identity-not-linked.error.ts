export class IdentityNotLinkedError extends Error {
  constructor() {
    super('This identity is not linked to a PaySplit account');
    this.name = 'IdentityNotLinkedError';
  }
}
