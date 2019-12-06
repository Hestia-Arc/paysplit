import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';

import { PaystackWebhookController } from './paystack-webhook.controller';
import { PaystackWebhookSignatureVerifier } from '../../infrastructure/providers/paystack/paystack-webhook-signature-verifier';
import { ProcessIncomeAccountAssignmentUseCase } from '../../application/use-cases/process-income-account-assignment.use-case';

describe('PaystackWebhookController', () => {
  let controller: PaystackWebhookController;
  let signatureVerifier: { verify: jest.Mock };
  let processAssignment: { execute: jest.Mock };

  const rawBody = Buffer.from(
    '{"event":"dedicatedaccount.assign.success","data":{}}',
  );

  beforeEach(async () => {
    signatureVerifier = {
      verify: jest.fn().mockReturnValue(true),
    };

    processAssignment = {
      execute: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaystackWebhookController],
      providers: [
        {
          provide: PaystackWebhookSignatureVerifier,
          useValue: signatureVerifier,
        },
        {
          provide: ProcessIncomeAccountAssignmentUseCase,
          useValue: processAssignment,
        },
      ],
    }).compile();

    controller = module.get<PaystackWebhookController>(
      PaystackWebhookController,
    );
  });

  it('rejects requests with an invalid signature', async () => {
    signatureVerifier.verify.mockReturnValue(false);

    await expect(
      controller.handle({ rawBody } as never, 'invalid-signature', {}),
    ).rejects.toThrow(UnauthorizedException);

    expect(processAssignment.execute).not.toHaveBeenCalled();
  });

  it('rejects requests without a raw body', async () => {
    await expect(
      controller.handle({} as never, 'valid-signature', {}),
    ).rejects.toThrow(UnauthorizedException);

    expect(processAssignment.execute).not.toHaveBeenCalled();
  });

  it('processes successful dedicated account assignments', async () => {
    const body = {
      event: 'dedicatedaccount.assign.success',
      data: {
        customer: {
          customer_code: 'CUS_test123',
        },
        dedicated_account: {
          account_number: '0123456789',
          account_name: 'Test Customer',
          bank: {
            name: 'Test Bank',
          },
        },
      },
    };

    await expect(
      controller.handle({ rawBody } as never, 'valid-signature', body),
    ).resolves.toEqual({ received: true });

    expect(processAssignment.execute).toHaveBeenCalledWith({
      provider: 'PAYSTACK',
      providerReference: 'CUS_test123',
      status: 'ACTIVE',
      accountNumber: '0123456789',
      accountName: 'Test Customer',
      bankName: 'Test Bank',
    });
  });

  it('processes failed dedicated account assignments', async () => {
    const body = {
      event: 'dedicatedaccount.assign.failed',
      data: {
        customer: {
          customer_code: 'CUS_test123',
        },
        dedicated_account: null,
      },
    };

    await expect(
      controller.handle({ rawBody } as never, 'valid-signature', body),
    ).resolves.toEqual({ received: true });

    expect(processAssignment.execute).toHaveBeenCalledWith({
      provider: 'PAYSTACK',
      providerReference: 'CUS_test123',
      status: 'FAILED',
    });
  });

  it('acknowledges unrelated valid Paystack events', async () => {
    const body = {
      event: 'charge.success',
      data: {},
    };

    await expect(
      controller.handle({ rawBody } as never, 'valid-signature', body),
    ).resolves.toEqual({ received: true });

    expect(processAssignment.execute).not.toHaveBeenCalled();
  });

  it('rejects malformed assignment payloads', async () => {
    const body = {
      event: 'dedicatedaccount.assign.success',
      data: {
        customer: {
          customer_code: 'CUS_test123',
        },
        dedicated_account: null,
      },
    };

    await expect(
      controller.handle({ rawBody } as never, 'valid-signature', body),
    ).rejects.toThrow(BadRequestException);

    expect(processAssignment.execute).not.toHaveBeenCalled();
  });
});
