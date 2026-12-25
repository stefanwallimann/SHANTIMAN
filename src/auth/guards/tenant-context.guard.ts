import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

@Injectable()
export class TenantContextGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    const tenantId = request.user?.tenantId;

    if (
      typeof tenantId !== 'string' ||
      tenantId.trim().length === 0
    ) {
      throw new ForbiddenException(
        'Tenant context required',
      );
    }

    // An inactive studio is readable, but not writable.
    if (
      request.user.tenantActive === false &&
      !['GET', 'HEAD'].includes(request.method)
    ) {
      throw new ForbiddenException(
        'Studio inactive',
      );
    }

    return true;
  }
}
