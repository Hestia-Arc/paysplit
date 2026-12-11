import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import {
  IDENTITY_PROVIDER,
  USER_REPOSITORY,
} from '../../application/ports/auth.tokens';

import type { IdentityProvider } from '../../application/ports/identity-provider.port';
import type { UserRepository } from '../../application/ports/user-repository.port';

import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY_PROVIDER)
    private readonly identityProvider: IdentityProvider,

    @Inject(USER_REPOSITORY)
    private readonly userRepository: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication token is required');
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      throw new UnauthorizedException('Authentication token is required');
    }

    let identity;

    try {
      identity = await this.identityProvider.verifyToken(token);
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired authentication token',
      );
    }

    const linkedIdentity = await this.userRepository.findIdentity(
      identity.provider,
      identity.providerSubject,
    );

    if (!linkedIdentity) {
      throw new UnauthorizedException(
        'Authenticated identity is not linked to a PaySplit account',
      );
    }

    const user = await this.userRepository.findById(linkedIdentity.userId);

    if (!user) {
      throw new UnauthorizedException('PaySplit account could not be found');
    }

    request.user = user;

    return true;
  }
}
