import { ProcessIncomingPaymentUseCase } from './process-incoming-payment.use-case';

import type { IncomeAccountRepository } from '../ports/income-account-repository.port';
import type { WalletRepository } from '../ports/wallet-repository.port';
import type { LedgerRepository } from '../ports/ledger-repository.port';
import type { IncomingPaymentVerification } from '../ports/incoming-payment-verification.port';
import type { IncomingPaymentSettlementRepository } from '../ports/incoming-payment-settlement-repository.port';

import type { IncomeAccount } from '../../domain/models/income-account';
import type { WalletWithLedgerAccount } from '../ports/wallet-repository.port';
import type { VerifiedIncomingPayment } from '../ports/incoming-payment-verification.port';

describe('ProcessIncomingPaymentUseCase', () => {
  let useCase: ProcessIncomingPaymentUseCase;

  let incomeAccountRepository: jest.Mocked<IncomeAccountRepository>;
  let walletRepository: jest.Mocked<WalletRepository>;
  let ledgerRepository: jest.Mocked<LedgerRepository>;
  let paymentVerification: jest.Mocked<IncomingPaymentVerification>;
  let settlementRepository: jest.Mocked<IncomingPaymentSettlementRepository>;

  const providerTransactionId = '12345';

  const verifiedPayment: VerifiedIncomingPayment = {
    providerTransactionId,
    providerRequestReference: 'paysplit-request-123',
    amount: '5000.00',
    currency: 'NGN',
    status: 'successful',
  };

  const incomeAccount: IncomeAccount = {
    id: 'income-account-123',
    userId: 'user-123',
    provider: 'FLUTTERWAVE',
    providerReference: 'flw-account-123',
    providerRequestReference: 'paysplit-request-123',
    accountNumber: '0123456789',
    accountName: 'Test User',
    bankName: 'Test Bank',
    currency: 'NGN',
    status: 'ACTIVE',
  };

  const wallet: WalletWithLedgerAccount = {
    id: 'wallet-123',
    userId: 'user-123',
    currency: 'NGN',
    status: 'ACTIVE',
    ledgerAccount: {
      id: 'wallet-ledger-123',
      type: 'WALLET',
      currency: 'NGN',
    },
  };

  const expectVerifyCalledWith = (input: { providerTransactionId: string }) => {
    expect(paymentVerification.verify.mock.calls).toContainEqual([input]);
  };

  const expectIncomeAccountLookup = (provider: string, reference: string) => {
    expect(
      incomeAccountRepository.findByProviderRequestReference.mock.calls,
    ).toContainEqual([provider, reference]);
  };

  const expectWalletLookup = (userId: string, currency: string) => {
    expect(walletRepository.findByUserAndCurrency.mock.calls).toContainEqual([
      userId,
      currency,
    ]);
  };

  const expectClearingAccountLookup = (currency: string) => {
    expect(
      ledgerRepository.getOrCreateExternalClearingAccount.mock.calls,
    ).toContainEqual([currency]);
  };

  beforeEach(() => {
    incomeAccountRepository = {
      findByUserAndCurrency: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findByProviderAndReference: jest.fn(),
      findByProviderRequestReference: jest.fn(),
    };

    walletRepository = {
      createWithLedgerAccount: jest.fn(),
      findByUserAndCurrency: jest.fn(),
    };

    ledgerRepository = {
      getOrCreateExternalClearingAccount: jest.fn(),
    } as jest.Mocked<LedgerRepository>;

    paymentVerification = {
      verify: jest.fn(),
    };

    settlementRepository = {
      settle: jest.fn(),
    };

    paymentVerification.verify.mockResolvedValue(verifiedPayment);
    incomeAccountRepository.findByProviderRequestReference.mockResolvedValue(
      incomeAccount,
    );
    walletRepository.findByUserAndCurrency.mockResolvedValue(wallet);
    ledgerRepository.getOrCreateExternalClearingAccount.mockResolvedValue(
      'clearing-123',
    );
    settlementRepository.settle.mockResolvedValue({
      id: 'payment-123',
      provider: 'FLUTTERWAVE',
      providerTransactionId,
      providerRequestReference: 'paysplit-request-123',
      incomeAccountId: 'income-account-123',
      amountMinor: 500000n,
      currency: 'NGN',
      status: 'COMPLETED',
      ledgerTransactionReference: 'FLUTTERWAVE-12345',
    });

    useCase = new ProcessIncomingPaymentUseCase(
      incomeAccountRepository,
      walletRepository,
      ledgerRepository,
      paymentVerification,
      settlementRepository,
    );
  });

  it('verifies and settles a successful incoming payment', async () => {
    await useCase.execute(providerTransactionId);

    expectVerifyCalledWith({ providerTransactionId });

    expectIncomeAccountLookup('FLUTTERWAVE', 'paysplit-request-123');

    expectWalletLookup('user-123', 'NGN');

    expectClearingAccountLookup('NGN');

    expect(settlementRepository.settle.mock.calls).toHaveLength(1);

    const settlementCall = settlementRepository.settle.mock.calls[0][0];

    expect(settlementCall.payment).toMatchObject({
      provider: 'FLUTTERWAVE',
      providerTransactionId,
      providerRequestReference: 'paysplit-request-123',
      incomeAccountId: 'income-account-123',
      amountMinor: 500000n,
      currency: 'NGN',
    });

    expect(settlementCall.ledgerTransaction.reference).toBe(
      'FLUTTERWAVE-12345',
    );
  });

  it('rejects an empty provider transaction ID', async () => {
    await expect(useCase.execute(' ')).rejects.toThrow(
      'Provider transaction ID is required',
    );

    expect(paymentVerification.verify.mock.calls).toHaveLength(0);
  });

  it('rejects a mismatched verified transaction ID', async () => {
    paymentVerification.verify.mockResolvedValue({
      ...verifiedPayment,
      providerTransactionId: 'different-id',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Verified transaction ID does not match the request',
    );

    expect(settlementRepository.settle.mock.calls).toHaveLength(0);
  });

  it('rejects an unsuccessful payment', async () => {
    paymentVerification.verify.mockResolvedValue({
      ...verifiedPayment,
      status: 'failed',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Incoming payment was not successful',
    );
  });

  it('rejects an unsupported currency', async () => {
    paymentVerification.verify.mockResolvedValue({
      ...verifiedPayment,
      currency: 'USD',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Unsupported incoming payment currency',
    );
  });

  it('rejects a missing income account', async () => {
    incomeAccountRepository.findByProviderRequestReference.mockResolvedValue(
      null,
    );

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Income account not found for this payment',
    );
  });

  it('rejects an inactive income account', async () => {
    incomeAccountRepository.findByProviderRequestReference.mockResolvedValue({
      ...incomeAccount,
      status: 'PENDING',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Income account is not active',
    );
  });

  it('rejects a missing wallet', async () => {
    walletRepository.findByUserAndCurrency.mockResolvedValue(null);

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Wallet not found for incoming payment',
    );
  });

  it('rejects an inactive wallet', async () => {
    walletRepository.findByUserAndCurrency.mockResolvedValue({
      ...wallet,
      status: 'SUSPENDED',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Wallet is not active',
    );
  });

  it('rejects an invalid payment amount', async () => {
    paymentVerification.verify.mockResolvedValue({
      ...verifiedPayment,
      amount: '5000.123',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Invalid incoming payment amount',
    );
  });

  it('rejects a zero payment amount', async () => {
    paymentVerification.verify.mockResolvedValue({
      ...verifiedPayment,
      amount: '0.00',
    });

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Incoming payment amount must be greater than zero',
    );
  });

  it('does not settle when payment verification fails', async () => {
    paymentVerification.verify.mockRejectedValue(
      new Error('Provider verification failed'),
    );

    await expect(useCase.execute(providerTransactionId)).rejects.toThrow(
      'Provider verification failed',
    );

    expect(settlementRepository.settle.mock.calls).toHaveLength(0);
  });
});
