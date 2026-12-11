import { Injectable } from '@nestjs/common';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { InvalidCredentialsError } from '../../application/errors/invalid-credentials.error';

import type {
  AuthenticatedIdentity,
  AuthenticateIdentityInput,
  IdentityProvider,
  IdentitySession,
  RegisterIdentityInput,
} from '../../application/ports/identity-provider.port';

interface FirebaseAuthResponse {
  localId: string;
  email: string;
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  emailVerified?: boolean;
}

interface FirebasePasswordResetResponse {
  email: string;
}

interface FirebaseErrorResponse {
  error?: {
    message?: string;
  };
}

interface FirebaseServiceAccount {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

@Injectable()
export class FirebaseIdentityAdapter implements IdentityProvider {
  private readonly adminAuth: Auth;
  private readonly apiKey: string;

  constructor() {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const apiKey = process.env.FIREBASE_WEB_API_KEY;
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

    if (!projectId || !apiKey || !serviceAccountJson) {
      throw new Error('Firebase environment configuration is incomplete');
    }

    this.apiKey = apiKey;

    let credentials: FirebaseServiceAccount;

    try {
      credentials = JSON.parse(serviceAccountJson) as FirebaseServiceAccount;
    } catch {
      throw new Error('Firebase service account configuration is invalid');
    }

    const clientEmail = credentials.client_email;
    const privateKey = credentials.private_key;

    if (credentials.project_id !== projectId || !clientEmail || !privateKey) {
      throw new Error('Firebase service account configuration is invalid');
    }

    const appName = 'paysplit-auth';

    const existingApp = getApps().find((app) => app.name === appName);

    const app =
      existingApp ??
      initializeApp(
        {
          credential: cert({
            projectId,
            clientEmail,
            privateKey,
          }),
          projectId,
        },
        appName,
      );

    this.adminAuth = getAuth(app);
  }

  async register(input: RegisterIdentityInput): Promise<IdentitySession> {
    const response = await this.requestAuthApi<FirebaseAuthResponse>(
      'accounts:signUp',
      {
        email: input.email,
        password: input.password,
        returnSecureToken: true,
      },
    );

    return this.toSession(response);
  }

  async authenticate(
    input: AuthenticateIdentityInput,
  ): Promise<IdentitySession> {
    const response = await this.requestAuthApi<FirebaseAuthResponse>(
      'accounts:signInWithPassword',
      {
        email: input.email,
        password: input.password,
        returnSecureToken: true,
      },
    );

    return this.toSession(response);
  }

  async verifyToken(token: string): Promise<AuthenticatedIdentity> {
    try {
      const decodedToken = await this.adminAuth.verifyIdToken(token, true);

      if (!decodedToken.email) {
        throw new Error('Verified identity has no email address');
      }

      return {
        provider: 'firebase',
        providerSubject: decodedToken.uid,
        email: decodedToken.email,
        emailVerified: decodedToken.email_verified ?? false,
      };
    } catch {
      throw new Error('Authentication token is invalid or expired');
    }
  }

  async requestPasswordReset(email: string): Promise<void> {
    await this.requestAuthApi<FirebasePasswordResetResponse>(
      'accounts:sendOobCode',
      {
        requestType: 'PASSWORD_RESET',
        email,
      },
      ['EMAIL_NOT_FOUND', 'USER_NOT_FOUND'],
    );
  }

  private async requestAuthApi<T>(
    operation: string,
    body: Record<string, string | boolean>,
    ignoredErrors: string[] = [],
  ): Promise<T> {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/${operation}?key=${this.apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );

    const result = (await response.json()) as T | FirebaseErrorResponse;

    if (!response.ok) {
      const providerMessage = (result as FirebaseErrorResponse).error?.message;

      if (
        providerMessage === 'INVALID_PASSWORD' ||
        providerMessage === 'EMAIL_NOT_FOUND' ||
        providerMessage === 'INVALID_LOGIN_CREDENTIALS'
      ) {
        throw new InvalidCredentialsError();
      }

      if (providerMessage && ignoredErrors.includes(providerMessage)) {
        return undefined as T;
      }

      throw new Error(this.mapFirebaseError(providerMessage));
    }

    return result as T;
  }

  private toSession(response: FirebaseAuthResponse): IdentitySession {
    return {
      identity: {
        provider: 'firebase',
        providerSubject: response.localId,
        email: response.email,
        emailVerified: response.emailVerified ?? false,
      },
      idToken: response.idToken,
      refreshToken: response.refreshToken,
      expiresIn: Number(response.expiresIn),
    };
  }

  private mapFirebaseError(error?: string): string {
    switch (error) {
      case 'EMAIL_EXISTS':
        return 'An account with this email already exists';

      case 'INVALID_EMAIL':
        return 'The email address is invalid';

      case 'INVALID_PASSWORD':
      case 'EMAIL_NOT_FOUND':
      case 'INVALID_LOGIN_CREDENTIALS':
        return 'Invalid email or password';

      case 'WEAK_PASSWORD':
        return 'The password does not meet Firebase requirements';

      case 'TOO_MANY_ATTEMPTS_TRY_LATER':
        return 'Too many authentication attempts. Try again later';

      default:
        return 'Authentication provider is temporarily unavailable';
    }
  }
}
