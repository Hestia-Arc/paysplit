import { Module } from '@nestjs/common';

import { RegisterUserUseCase } from './application/use-cases/register-user.use-case';

import {
  IDENTITY_PROVIDER,
  USER_REPOSITORY,
} from './application/ports/auth.tokens';

import { DatabaseModule } from '../database/database.module';

import { FirebaseIdentityAdapter } from './infrastructure/identity/firebase-identity.adapter';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user.repository';

import { AuthController } from './presentation/auth.controller';

import type { IdentityProvider } from './application/ports/identity-provider.port';
import type { UserRepository } from './application/ports/user-repository.port';
import { LoginUserUseCase } from './application/use-cases/login-user.use-case';
import { RequestPasswordResetUseCase } from './application/use-cases/request-password-reset.use-case';
import { AuthenticationGuard } from './presentation/guards/authentication.guard';

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
    {
      provide: IDENTITY_PROVIDER,
      useClass: FirebaseIdentityAdapter,
    },
    {
      provide: RegisterUserUseCase,
      useFactory: (
        identityProvider: IdentityProvider,
        userRepository: UserRepository,
      ) => new RegisterUserUseCase(identityProvider, userRepository),
      inject: [IDENTITY_PROVIDER, USER_REPOSITORY],
    },
    {
      provide: LoginUserUseCase,
      useFactory: (
        identityProvider: IdentityProvider,
        userRepository: UserRepository,
      ) => new LoginUserUseCase(identityProvider, userRepository),
      inject: [IDENTITY_PROVIDER, USER_REPOSITORY],
    },
    {
      provide: RequestPasswordResetUseCase,
      useFactory: (identityProvider: IdentityProvider) =>
        new RequestPasswordResetUseCase(identityProvider),
      inject: [IDENTITY_PROVIDER],
    },
    AuthenticationGuard,
  ],
  exports: [IDENTITY_PROVIDER, USER_REPOSITORY, AuthenticationGuard],
})
export class AuthModule {}
