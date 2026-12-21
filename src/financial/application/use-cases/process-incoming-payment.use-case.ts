import { Inject, Injectable } from '@nestjs/common';

import { INCOME_ACCOUNT_REPOSITORY } from '../ports/income-account-repository.port';
import type { IncomeAccountRepository } from '../ports/income-account-repository.port';

import { WALLET_REPOSITORY } from '../ports/wallet-repository.port';
import type { WalletRepository } from '../ports/wallet-repository.port';

import { LEDGER_REPOSITORY } from '../ports/ledger-repository.port';
import type { LedgerRepository } from '../ports/ledger-repository.port';

import { INCOMING_PAYMENT_VERIFICATION } from '../ports/incoming-payment-verification.port';
import type { IncomingPaymentVerification } from '../ports/incoming-payment-verification.port';

import { INCOMING_PAYMENT_SETTLEMENT_REPOSITORY } from '../ports/incoming-payment-settlement-repository.port';
import type { IncomingPaymentSettlementRepository } from '../ports/incoming-payment-settlement-repository.port';

import {
  LedgerEntry,
  LedgerEntryDirection,
} from '../../domain/entities/ledger-entry.entity';
import { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';
import { Money } from '../../domain/value-objects/money';

@Injectable()
export class ProcessIncomingPaymentUseCase {
  constructor(
    @Inject(INCOME_ACCOUNT_REPOSITORY)
    private readonly incomeAccountRepository: IncomeAccountRepository,

    @Inject(WALLET_REPOSITORY)
    private readonly walletRepository: WalletRepository,

    @Inject(LEDGER_REPOSITORY)
    private readonly ledgerRepository: LedgerRepository,

    @Inject(INCOMING_PAYMENT_VERIFICATION)
    private readonly paymentVerification: IncomingPaymentVerification,

    @Inject(INCOMING_PAYMENT_SETTLEMENT_REPOSITORY)
    private readonly settlementRepository: IncomingPaymentSettlementRepository,
  ) {}

  async execute(providerTransactionId: string): Promise<void> {
    if (!providerTransactionId?.trim()) {
      throw new Error('Provider transaction ID is required');
    }

    const verifiedPayment = await this.paymentVerification.verify({
      providerTransactionId,
    });

    if (verifiedPayment.providerTransactionId !== providerTransactionId) {
      throw new Error('Verified transaction ID does not match the request');
    }

    if (verifiedPayment.status.toLowerCase() !== 'successful') {
      throw new Error('Incoming payment was not successful');
    }

    if (verifiedPayment.currency !== 'NGN') {
      throw new Error('Unsupported incoming payment currency');
    }

    const incomeAccount =
      await this.incomeAccountRepository.findByProviderRequestReference(
        'FLUTTERWAVE',
        verifiedPayment.providerRequestReference,
      );

    if (!incomeAccount) {
      throw new Error('Income account not found for this payment');
    }

    if (incomeAccount.status !== 'ACTIVE') {
      throw new Error('Income account is not active');
    }

    if (incomeAccount.provider !== 'FLUTTERWAVE') {
      throw new Error('Income account provider does not match');
    }

    if (incomeAccount.currency !== verifiedPayment.currency) {
      throw new Error('Income account currency does not match payment');
    }

    const wallet = await this.walletRepository.findByUserAndCurrency(
      incomeAccount.userId,
      verifiedPayment.currency,
    );

    if (!wallet) {
      throw new Error('Wallet not found for incoming payment');
    }

    if (wallet.status !== 'ACTIVE') {
      throw new Error('Wallet is not active');
    }

    if (
      wallet.ledgerAccount.type !== 'WALLET' ||
      wallet.ledgerAccount.currency !== verifiedPayment.currency
    ) {
      throw new Error('Invalid wallet ledger account');
    }

    const amountMinor = this.toMinorUnits(verifiedPayment.amount);

    if (amountMinor <= 0n) {
      throw new Error('Incoming payment amount must be greater than zero');
    }

    const clearingAccountId =
      await this.ledgerRepository.getOrCreateExternalClearingAccount(
        verifiedPayment.currency,
      );

    const ledgerTransactionReference = `FLUTTERWAVE-${verifiedPayment.providerTransactionId}`;

    const ledgerTransaction = LedgerTransaction.create({
      reference: ledgerTransactionReference,
      description: 'Incoming Flutterwave payment',
      entries: [
        LedgerEntry.create({
          accountId: clearingAccountId,
          direction: LedgerEntryDirection.DEBIT,
          amount: Money.of(amountMinor, verifiedPayment.currency),
        }),
        LedgerEntry.create({
          accountId: wallet.ledgerAccount.id,
          direction: LedgerEntryDirection.CREDIT,
          amount: Money.of(amountMinor, verifiedPayment.currency),
        }),
      ],
    });

    await this.settlementRepository.settle({
      payment: {
        provider: 'FLUTTERWAVE',
        providerTransactionId: verifiedPayment.providerTransactionId,
        providerRequestReference: verifiedPayment.providerRequestReference,
        incomeAccountId: incomeAccount.id,
        amountMinor,
        currency: verifiedPayment.currency,
      },
      ledgerTransaction,
    });
  }

  private toMinorUnits(amount: string): bigint {
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
      throw new Error('Invalid incoming payment amount');
    }

    const [naira, kobo = ''] = amount.split('.');

    return BigInt(naira) * 100n + BigInt(kobo.padEnd(2, '0'));
  }
}
