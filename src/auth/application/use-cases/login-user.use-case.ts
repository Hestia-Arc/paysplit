import { IdentityProvider } from '../ports/identity-provider.port';
import { UserRepository } from '../ports/user-repository.port';
import { IdentityNotLinkedError } from '../errors/identity-not-linked.error';

export interface LoginUserInput {
  email: string;
  password: string;
}

export class LoginUserUseCase {
  constructor(
    private readonly identityProvider: IdentityProvider,
    private readonly userRepository: UserRepository,
  ) {}

  async execute(input: LoginUserInput) {
    const session = await this.identityProvider.authenticate({
      email: input.email,
      password: input.password,
    });

    const identity = await this.userRepository.findIdentity(
      session.identity.provider,
      session.identity.providerSubject,
    );

    if (!identity) {
      throw new IdentityNotLinkedError();
    }

    const user = await this.userRepository.findById(identity.userId);

    if (!user) {
      throw new IdentityNotLinkedError();
    }

    return {
      user,
      session,
    };
  }
}
