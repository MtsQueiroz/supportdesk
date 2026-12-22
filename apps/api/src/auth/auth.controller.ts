import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { CurrentAccount, Public } from './access';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthService } from './auth.service';
import { readSession, sessionCookie, sessionDuration } from './session';
import type { Account } from './session';

function cookieOptions(): CookieOptions {
  const origin = new URL(process.env.APP_ORIGIN ?? 'http://localhost:3000');
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: origin.protocol === 'https:' || process.env.COOKIE_SECURE === 'true',
    path: '/',
  };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) { }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  @Post('register')
  async register(
    @Body() input: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { account, token } = await this.auth.register(input, readSession(request));
    response.cookie(sessionCookie, token, { ...cookieOptions(), maxAge: sessionDuration });
    return account;
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() input: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { account, token } = await this.auth.login(input, readSession(request));
    response.cookie(sessionCookie, token, { ...cookieOptions(), maxAge: sessionDuration });
    return account;
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('demo')
  async startDemo(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const { account, token } = await this.auth.startDemo(readSession(request));
    response.cookie(sessionCookie, token, { ...cookieOptions(), maxAge: sessionDuration });
    return account;
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(readSession(request));
    response.clearCookie(sessionCookie, cookieOptions());
  }

  @Get('me')
  me(@CurrentAccount() account: Account) {
    return account;
  }
}
