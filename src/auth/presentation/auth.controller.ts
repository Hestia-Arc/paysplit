import {
  ConflictException,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Body,
  Get,
  Req,
  UseGuards,
} from '@nestjs/common';

import { RegisterUserUseCase } from '../application/use-cases/register-user.use-case';
import { EmailAlreadyRegisteredError } from '../application/errors/email-already-registered.error';
import { RegisterUserDto } from './dto/register-user.dto';
import { UnauthorizedException } from '@nestjs/common';

import { LoginUserUseCase } from '../application/use-cases/login-user.use-case';
import { LoginUserDto } from './dto/login-user.dto';
import { InvalidCredentialsError } from '../application/errors/invalid-credentials.error';
import { IdentityNotLinkedError } from '../application/errors/identity-not-linked.error';
import { RequestPasswordResetUseCase } from '../application/use-cases/request-password-reset.use-case';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ApiBearerAuth } from '@nestjs/swagger';

import { AuthenticationGuard } from './guards/authentication.guard';
import type { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly loginUserUseCase: LoginUserUseCase,
    private readonly requestPasswordResetUseCase: RequestPasswordResetUseCase,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterUserDto) {
    try {
      const result = await this.registerUserUseCase.execute(dto);

      return {
        user: result.user,
        session: {
          idToken: result.session.idToken,
          refreshToken: result.session.refreshToken,
          expiresIn: result.session.expiresIn,
        },
      };
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) {
        throw new ConflictException(error.message);
      }

      throw error;
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginUserDto) {
    try {
      const result = await this.loginUserUseCase.execute(dto);

      return {
        user: result.user,
        session: {
          idToken: result.session.idToken,
          refreshToken: result.session.refreshToken,
          expiresIn: result.session.expiresIn,
        },
      };
    } catch (error) {
      if (
        error instanceof InvalidCredentialsError ||
        error instanceof IdentityNotLinkedError
      ) {
        throw new UnauthorizedException('Invalid email or password');
      }

      throw error;
    }
  }

  @Post('password-reset')
  @HttpCode(HttpStatus.OK)
  async requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    await this.requestPasswordResetUseCase.execute(dto.email);

    return {
      message:
        'If an account exists with this email, a password reset link will be sent.',
    };
  }

  @Get('me')
  @UseGuards(AuthenticationGuard)
  @ApiBearerAuth()
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
