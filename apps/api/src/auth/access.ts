import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@prisma/client';
import type { AuthenticatedRequest } from './session';

export const publicRouteKey = 'publicRoute';
export const rolesKey = 'roles';
export const Public = () => SetMetadata(publicRouteKey, true);
export const Roles = (...roles: Role[]) => SetMetadata(rolesKey, roles);

export const CurrentAccount = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().account;
});
