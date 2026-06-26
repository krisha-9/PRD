import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { AuthorizationService } from '../services/authorization.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly authorizationService: AuthorizationService
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (!requiredPermissions || requiredPermissions.length === 0) {
            return true;
        }

        const request = context.switchToHttp().getRequest();
        const user = request.user;
        if (!user || !user.sub) {
            return false;
        }

        const userPermissions = await this.authorizationService.cacheUserPermissions(user.sub);
        const missingPermissions = requiredPermissions.filter(perm => !userPermissions.includes(perm));

        if (missingPermissions.length > 0) {
            const ipAddress = request.ip || request.connection?.remoteAddress;
            const userAgent = request.headers['user-agent'];

            for (const perm of missingPermissions) {
                const [resource, action] = perm.split(':');
                await this.authorizationService.logAuthorizationFailure(
                    user.sub,
                    resource || 'unknown',
                    action || 'unknown',
                    ipAddress,
                    userAgent
                );
                await this.authorizationService.logEscalationAttempt(
                    user.sub,
                    perm,
                    ipAddress,
                    userAgent
                );
            }

            throw new ForbiddenException('Insufficient permissions');
        }

        return true;
    }
}
