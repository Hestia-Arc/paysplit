export interface VerifyIncomingPaymentInput {
  providerTransactionId: string;
}

export interface VerifiedIncomingPayment {
  providerTransactionId: string;
  providerRequestReference: string;
  amount: string;
  currency: string;
  status: string;
}

export interface IncomingPaymentVerification {
  verify(input: VerifyIncomingPaymentInput): Promise<VerifiedIncomingPayment>;
}

export const INCOMING_PAYMENT_VERIFICATION = Symbol(
  'INCOMING_PAYMENT_VERIFICATION',
);
