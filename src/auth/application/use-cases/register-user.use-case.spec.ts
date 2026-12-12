import { RegisterUserUseCase } from './register-user.use-case';
import { IdentityProvider } from '../ports/identity-provider.port';
import { UserRepository } from '../ports/user-repository.port';
import { UserIdentity } from '../../domain/entities/user-identity.entity';

describe('RegisterUserUseCase', () => {
  let useCase: RegisterUserUseCase;
  let identityProvider: jest.Mocked<IdentityProvider>;
  let userRepository: jest.Mocked<UserRepository>;

  beforeEach(() => {
    identityProvider = {
      register: jest.fn(),
      authenticate: jest.fn(),
      verifyToken: jest.fn(),
      requestPasswordReset: jest.fn(),
    };

    userRepository = {
      createWithIdentity: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      findIdentity: jest.fn(),
    };

    useCase = new RegisterUserUseCase(identityProvider, userRepository);
  });

  it('should register a user and associate their identity', async () => {
    const session = {
      identity: {
        provider: 'firebase',
        providerSubject: 'external-user-123',
        email: 'test@example.com',
        emailVerified: false,
      },
      idToken: 'test-id-token',
      refreshToken: 'test-refresh-token',
      expiresIn: 3600,
    };

    const user = {
      id: 'user-123',
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phone: null,
      countryCode: 'NG',
    };

    const identity = new UserIdentity(
      'identity-123',
      user.id,
      'firebase',
      'external-user-123',
    );

    userRepository.findByEmail.mockResolvedValue(null);

    identityProvider.register.mockResolvedValue(session);

    userRepository.createWithIdentity.mockResolvedValue({
      user,
      identity,
    });

    const result = await useCase.execute({
      email: 'test@example.com',
      password: 'Password123!',
      firstName: 'John',
      lastName: 'Doe',
    });

    expect(userRepository.findByEmail.mock.calls).toContainEqual([
      'test@example.com',
    ]);

    expect(identityProvider.register.mock.calls).toContainEqual([
      {
        email: 'test@example.com',
        password: 'Password123!',
      },
    ]);

    expect(userRepository.createWithIdentity.mock.calls).toContainEqual([
      {
        user: {
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
          phone: undefined,
        },
        identity: {
          provider: 'firebase',
          providerSubject: 'external-user-123',
        },
      },
    ]);

    expect(result).toEqual({
      user,
      session,
    });
  });

  it('should reject registration when the email already exists', async () => {
    userRepository.findByEmail.mockResolvedValue({
      id: 'existing-user',
      email: 'test@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
      phone: null,
      countryCode: 'NG',
    });

    await expect(
      useCase.execute({
        email: 'test@example.com',
        password: 'Password123!',
        firstName: 'John',
        lastName: 'Doe',
      }),
    ).rejects.toThrow('A user with this email already exists');

    expect(identityProvider.register.mock.calls).toHaveLength(0);
    expect(userRepository.createWithIdentity.mock.calls).toHaveLength(0);
  });
});
