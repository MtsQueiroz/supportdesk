import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { publicRouteKey, rolesKey } from './access';
import { accountSelect, readSession, tokenHash } from './session';
import type { AuthenticatedRequest } from './session';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService, private readonly reflector: Reflector) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(publicRouteKey, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSession(request);
    if (!token) throw new UnauthorizedException('Sign in to continue.');

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: tokenHash(token) },
      select: { expiresAt: true, user: { select: accountSelect } },
    });
    const now = new Date();
    if (!session?.user.active || session.expiresAt <= now
      || (session.user.demoExpiresAt && session.user.demoExpiresAt <= now)) {
      throw new UnauthorizedException('Your session has expired. Sign in again.');
    }

    const roles = this.reflector.getAllAndOverride<Role[]>(rolesKey, targets);
    if (roles && !roles.includes(session.user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action.');
    }
    request.account = session.user;
    return true;
  }
}
