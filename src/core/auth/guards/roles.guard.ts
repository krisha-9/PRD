import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthorizationService } from '../services/authorization.service';

@Injectable()
export class RolesGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly authorizationService: AuthorizationService
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (!requiredRoles || requiredRoles.length === 0) {
            return true;
        }

        const request = context.switchToHttp().getRequest();
        const user = request.user;
        if (!user || !user.sub) {
            return false;
        }

        const hasRole = await this.authorizationService.checkUserRoles(user.sub, requiredRoles);
        if (!hasRole) {
            const ipAddress = request.ip || request.connection?.remoteAddress;
            const userAgent = request.headers['user-agent'];
            for (const role of requiredRoles) {
                await this.authorizationService.logEscalationAttempt(user.sub, role, ipAddress, userAgent);
            }
            throw new ForbiddenException('Insufficient role permissions');
        }

        return true;
    }
}
