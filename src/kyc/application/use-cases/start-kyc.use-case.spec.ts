import { StartKycUseCase } from './start-kyc.use-case';
import { KycStatus } from '../../domain/enums/kyc-status.enum';
import { KycUserNotFoundError } from '../errors/kyc-user-not-found.error';

import type { UserRepository } from '../../../auth/application/ports/user-repository.port';
import type { KycVerificationRepository } from '../ports/kyc-verification-repository.port';
import { KycVerification } from '../../domain/entities/kyc-verification.entity';

import type {
  StartKycInput,
  VerificationSession,
} from '../ports/verification-provider.port';

describe('StartKycUseCase', () => {
  let useCase: StartKycUseCase;

  let userRepository: {
    findById: jest.Mock;
  };

  let verificationRepository: {
    create: jest.Mock;
  };

  let providerRouter: {
    forCountry: jest.Mock;
  };

  let capturedProviderInput: StartKycInput | undefined;

  let dojahProvider: {
    createVerificationSession: (
      input: StartKycInput,
    ) => Promise<VerificationSession>;
    getStatus: () => Promise<unknown>;
    verifyWebhook: () => Promise<unknown>;
  };

  let savedVerification: KycVerification | undefined;

  let providerError: Error | undefined;

  const user = {
    id: 'user-123',
    firstName: 'Esther',
    lastName: 'Test',
    email: 'esther@example.com',
    phone: '08012345678',
    countryCode: 'NG',
  };

  const session: VerificationSession = {
    providerReference: 'dojah-ref-123',
    launchConfig: {
      mode: 'embedded',
      scriptUrl: 'https://widget.dojah.io/widget.js',
      publicConfig: {},
    },
    status: KycStatus.PENDING,
  };

  beforeEach(() => {
    capturedProviderInput = undefined;
    savedVerification = undefined;

    userRepository = {
      findById: jest.fn(),
    };

    verificationRepository = {
      create: jest.fn((verification: KycVerification): Promise<void> => {
        savedVerification = verification;
        return Promise.resolve();
      }),
    };

    dojahProvider = {
      createVerificationSession: (
        input: StartKycInput,
      ): Promise<VerificationSession> => {
        capturedProviderInput = input;

        if (providerError) {
          return Promise.reject(providerError);
        }

        return Promise.resolve(session);
      },
      getStatus: () => Promise.resolve(undefined),
      verifyWebhook: () => Promise.resolve(undefined),
    };

    providerRouter = {
      forCountry: jest.fn().mockReturnValue({
        name: 'dojah',
        provider: dojahProvider,
      }),
    };

    useCase = new StartKycUseCase(
      userRepository as unknown as UserRepository,
      verificationRepository as unknown as KycVerificationRepository,
      providerRouter,
    );
  });

  it('throws when the user does not exist', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(useCase.execute({ userId: 'missing-user' })).rejects.toThrow(
      KycUserNotFoundError,
    );

    expect(providerRouter.forCountry).not.toHaveBeenCalled();
    expect(verificationRepository.create).not.toHaveBeenCalled();
  });

  it('selects a verification provider using the user country', async () => {
    userRepository.findById.mockResolvedValue(user);

    await useCase.execute({ userId: user.id });

    expect(providerRouter.forCountry).toHaveBeenCalledWith('NG');
  });

  it('creates a verification session using the user profile and generated reference', async () => {
    userRepository.findById.mockResolvedValue(user);

    await useCase.execute({ userId: user.id });

    expect(capturedProviderInput).toBeDefined();

    expect(capturedProviderInput?.userId).toBe(user.id);
    expect(capturedProviderInput?.firstName).toBe(user.firstName);
    expect(capturedProviderInput?.lastName).toBe(user.lastName);
    expect(capturedProviderInput?.email).toBe(user.email);
    expect(capturedProviderInput?.phone).toBe(user.phone);
    expect(capturedProviderInput?.countryCode).toBe(user.countryCode);

    expect(typeof capturedProviderInput?.providerReference).toBe('string');
    expect(capturedProviderInput?.providerReference).not.toBe('');
  });
  it('saves the verification and returns the session details', async () => {
    userRepository.findById.mockResolvedValue(user);

    const result = await useCase.execute({ userId: user.id });

    expect(verificationRepository.create).toHaveBeenCalledTimes(1);
    expect(savedVerification).toBeDefined();
    expect(capturedProviderInput).toBeDefined();

    expect(savedVerification?.userId).toBe(user.id);
    expect(savedVerification?.provider).toBe('dojah');

    expect(savedVerification?.providerReference).toBe(
      capturedProviderInput?.providerReference,
    );

    expect(savedVerification?.status).toBe(KycStatus.PENDING);

    expect(result.verificationId).toBe(savedVerification?.id);
    expect(result.providerReference).toBe(
      capturedProviderInput?.providerReference,
    );

    expect(result.launchConfig).toEqual(session.launchConfig);
    expect(result.status).toBe(KycStatus.PENDING);
  });

  it('does not save a verification when the provider fails', async () => {
    userRepository.findById.mockResolvedValue(user);

    providerError = new Error('Provider unavailable');

    await expect(useCase.execute({ userId: user.id })).rejects.toThrow(
      'Provider unavailable',
    );

    expect(verificationRepository.create).not.toHaveBeenCalled();
  });
});
