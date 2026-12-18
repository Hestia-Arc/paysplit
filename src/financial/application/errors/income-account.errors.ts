export class IncomeAccountUserNotFoundError extends Error {
  constructor() {
    super('User was not found.');
    this.name = 'IncomeAccountUserNotFoundError';
  }
}

export class IncomeAccountKycNotApprovedError extends Error {
  constructor() {
    super('User must have approved KYC before creating an income account.');
    this.name = 'IncomeAccountKycNotApprovedError';
  }
}

export class UnsupportedIncomeAccountCountryError extends Error {
  constructor() {
    super('Income accounts are currently supported only in Nigeria.');
    this.name = 'UnsupportedIncomeAccountCountryError';
  }
}
