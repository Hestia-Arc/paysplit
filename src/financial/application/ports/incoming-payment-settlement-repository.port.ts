import type { LedgerTransaction } from '../../domain/entities/ledger-transaction.entity';
import type {
  CreateIncomingPaymentInput,
  IncomingPaymentRecord,
} from './incoming-payment-repository.port';

export interface SettleIncomingPaymentInput {
  payment: CreateIncomingPaymentInput;
  ledgerTransaction: LedgerTransaction;
}

export interface IncomingPaymentSettlementRepository {
  settle(input: SettleIncomingPaymentInput): Promise<IncomingPaymentRecord>;
}

export const INCOMING_PAYMENT_SETTLEMENT_REPOSITORY = Symbol(
  'INCOMING_PAYMENT_SETTLEMENT_REPOSITORY',
);
