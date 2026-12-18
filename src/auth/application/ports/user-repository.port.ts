import { UserIdentity } from '../../domain/entities/user-identity.entity';

export type UserKycStatus = 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

export interface CreateUserInput {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface CreateUserIdentityInput {
  userId: string;
  provider: string;
  providerSubject: string;
}

export interface UserRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  countryCode: string;
  kycStatus: UserKycStatus;
}

export interface CreateUserWithIdentityInput {
  user: CreateUserInput;
  identity: Omit<CreateUserIdentityInput, 'userId'>;
}

export interface CreatedUserWithIdentity {
  user: UserRecord;
  identity: UserIdentity;
}

export interface UserRepository {
  createWithIdentity(
    input: CreateUserWithIdentityInput,
  ): Promise<CreatedUserWithIdentity>;

  findById(userId: string): Promise<UserRecord | null>;

  findByEmail(email: string): Promise<UserRecord | null>;

  findIdentity(
    provider: string,
    providerSubject: string,
  ): Promise<UserIdentity | null>;
}
