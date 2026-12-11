import { IdentityProvider } from '../ports/identity-provider.port';

import { UserRepository } from '../ports/user-repository.port';

import { EmailAlreadyRegisteredError } from '../errors/email-already-registered.error';

export interface RegisterUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export class RegisterUserUseCase {
  constructor(
    private readonly identityProvider: IdentityProvider,
    private readonly userRepository: UserRepository,
  ) {}

  async execute(input: RegisterUserInput) {
    const existingUser = await this.userRepository.findByEmail(input.email);

    if (existingUser) {
      throw new EmailAlreadyRegisteredError();
    }

    const session = await this.identityProvider.register({
      email: input.email,
      password: input.password,
    });

    const result = await this.userRepository.createWithIdentity({
      user: {
        email: session.identity.email,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
      },
      identity: {
        provider: session.identity.provider,
        providerSubject: session.identity.providerSubject,
      },
    });

    return {
      user: result.user,
      session,
    };

    // const user = await this.userRepository.create({
    //   email: session.identity.email,
    //   firstName: input.firstName,
    //   lastName: input.lastName,
    //   phone: input.phone,
    // });

    // await this.userRepository.createIdentity({
    //   userId: user.id,
    //   provider: session.identity.provider,
    //   providerSubject: session.identity.providerSubject,
    // });

    // return {
    //   user,
    //   session,
    // };
  }
}
