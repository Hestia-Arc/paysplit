import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';

import { FlutterwaveWebhookController } from './flutterwave-webhook.controller';
import { FlutterwaveWebhookSignatureVerifier } from '../../infrastructure/providers/flutterwave/flutterwave-webhook-signature-verifier';
import { ProcessIncomingPaymentUseCase } from '../../application/use-cases/process-incoming-payment.use-case';

describe('FlutterwaveWebhookController', () => {
  let controller: FlutterwaveWebhookController;
  let signatureVerifier: { verify: jest.Mock };
  let processIncomingPayment: { execute: jest.Mock };

  beforeEach(async () => {
    signatureVerifier = {
      verify: jest.fn().mockReturnValue(true),
    };

    processIncomingPayment = {
      execute: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FlutterwaveWebhookController],
      providers: [
        {
          provide: FlutterwaveWebhookSignatureVerifier,
          useValue: signatureVerifier,
        },
        {
          provide: ProcessIncomingPaymentUseCase,
          useValue: processIncomingPayment,
        },
      ],
    }).compile();

    controller = module.get<FlutterwaveWebhookController>(
      FlutterwaveWebhookController,
    );
  });

  it('rejects requests with an invalid signature', async () => {
    signatureVerifier.verify.mockReturnValue(false);

    await expect(
      controller.handle('invalid-signature', {
        event: 'charge.completed',
        data: { id: 12345 },
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(processIncomingPayment.execute).not.toHaveBeenCalled();
  });

  it('acknowledges unrelated valid Flutterwave events', async () => {
    await expect(
      controller.handle('valid-signature', {
        event: 'transfer.completed',
        data: {},
      }),
    ).resolves.toEqual({ received: true });

    expect(processIncomingPayment.execute).not.toHaveBeenCalled();
  });

  it('rejects malformed charge.completed payloads', async () => {
    await expect(
      controller.handle('valid-signature', {
        event: 'charge.completed',
        data: null,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(processIncomingPayment.execute).not.toHaveBeenCalled();
  });

  it('rejects charge.completed events without a valid transaction ID', async () => {
    await expect(
      controller.handle('valid-signature', {
        event: 'charge.completed',
        data: { id: 'invalid-id' },
      }),
    ).rejects.toThrow(BadRequestException);

    expect(processIncomingPayment.execute).not.toHaveBeenCalled();
  });

  it('processes valid charge.completed events', async () => {
    await expect(
      controller.handle('valid-signature', {
        event: 'charge.completed',
        data: {
          id: 288192886,
          status: 'successful',
          amount: 50000,
          currency: 'NGN',
        },
      }),
    ).resolves.toEqual({ received: true });

    expect(processIncomingPayment.execute).toHaveBeenCalledWith('288192886');
  });

  it('accepts numeric transaction IDs supplied as strings', async () => {
    await expect(
      controller.handle('valid-signature', {
        event: 'charge.completed',
        data: { id: '288192886' },
      }),
    ).resolves.toEqual({ received: true });

    expect(processIncomingPayment.execute).toHaveBeenCalledWith('288192886');
  });

  it('propagates incoming payment processing failures', async () => {
    processIncomingPayment.execute.mockRejectedValue(
      new Error('Payment verification failed'),
    );

    await expect(
      controller.handle('valid-signature', {
        event: 'charge.completed',
        data: { id: 288192886 },
      }),
    ).rejects.toThrow('Payment verification failed');
  });
});
