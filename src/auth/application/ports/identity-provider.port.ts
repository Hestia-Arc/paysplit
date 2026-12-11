export interface RegisterIdentityInput {
  email: string;
  password: string;
}

export interface AuthenticateIdentityInput {
  email: string;
  password: string;
}

export interface AuthenticatedIdentity {
  provider: string;
  providerSubject: string;
  email: string;
  emailVerified: boolean;
}

export interface IdentitySession {
  identity: AuthenticatedIdentity;
  idToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface IdentityProvider {
  register(input: RegisterIdentityInput): Promise<IdentitySession>;

  authenticate(input: AuthenticateIdentityInput): Promise<IdentitySession>;

  verifyToken(token: string): Promise<AuthenticatedIdentity>;

  requestPasswordReset(email: string): Promise<void>;
}
