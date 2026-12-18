import { Inject, Injectable } from '@nestjs/common';

import type { PrismaService } from '../../../database/prisma.service';
import { PRISMA_SERVICE } from '../../../database/database.tokens';
import { UserIdentity } from '../../domain/entities/user-identity.entity';

import type {
  CreatedUserWithIdentity,
  CreateUserWithIdentityInput,
  UserKycStatus,
  UserRecord,
  UserRepository,
} from '../../application/ports/user-repository.port';

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(
    @Inject(PRISMA_SERVICE)
    private readonly prisma: PrismaService,
  ) {}

  async createWithIdentity(
    input: CreateUserWithIdentityInput,
  ): Promise<CreatedUserWithIdentity> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.user.email,
          firstName: input.user.firstName,
          lastName: input.user.lastName,
          phone: input.user.phone ?? null,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          countryCode: true,
          kycStatus: true,
        },
      });

      const identity = await tx.userIdentity.create({
        data: {
          userId: user.id,
          provider: input.identity.provider,
          providerSubject: input.identity.providerSubject,
        },
      });

      return {
        user: this.toUserRecord(user),
        identity: new UserIdentity(
          identity.id,
          identity.userId,
          identity.provider,
          identity.providerSubject,
        ),
      };
    });
  }

  async findById(userId: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        countryCode: true,
        kycStatus: true,
      },
    });

    return user ? this.toUserRecord(user) : null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        countryCode: true,
        kycStatus: true,
      },
    });

    return user ? this.toUserRecord(user) : null;
  }

  async findIdentity(
    provider: string,
    providerSubject: string,
  ): Promise<UserIdentity | null> {
    const identity = await this.prisma.userIdentity.findUnique({
      where: {
        provider_providerSubject: {
          provider,
          providerSubject,
        },
      },
    });

    if (!identity) {
      return null;
    }

    return new UserIdentity(
      identity.id,
      identity.userId,
      identity.provider,
      identity.providerSubject,
    );
  }

  private toUserRecord(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    countryCode: string;
    kycStatus: UserKycStatus;
  }): UserRecord {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      countryCode: user.countryCode,
      kycStatus: user.kycStatus,
    };
  }
}
