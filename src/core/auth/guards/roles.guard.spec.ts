import { Test, TestingModule } from '@nestjs/testing';
import { RolesGuard } from './roles.guard';
import { Reflector } from '@nestjs/core';
import { AuthorizationService } from '../services/authorization.service';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';

describe('RolesGuard', () => {
    let guard: RolesGuard;
    let mockReflector: any;
    let mockAuthService: any;

    beforeEach(async () => {
        mockReflector = {
            getAllAndOverride: jest.fn(),
        };
        mockAuthService = {
            checkUserRoles: jest.fn(),
            logEscalationAttempt: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RolesGuard,
                { provide: Reflector, useValue: mockReflector },
                { provide: AuthorizationService, useValue: mockAuthService },
            ],
        }).compile();

        guard = module.get<RolesGuard>(RolesGuard);
    });

    const createMockExecutionContext = (userPayload: any, rolesMetadata: string[] | undefined, reqIp = '127.0.0.1', userAgent = 'test-agent'): ExecutionContext => {
        mockReflector.getAllAndOverride.mockReturnValue(rolesMetadata);
        return {
            getHandler: jest.fn(),
            getClass: jest.fn(),
            switchToHttp: () => ({
                getRequest: () => ({
                    user: userPayload,
                    ip: reqIp,
                    headers: { 'user-agent': userAgent },
                }),
            }),
        } as unknown as ExecutionContext;
    };

    it('✓ should allow access if no roles are required', async () => {
        const context = createMockExecutionContext({ sub: 'user-id' }, undefined);
        const result = await guard.canActivate(context);
        expect(result).toBe(true);
    });

    it('✓ should allow access if user has the required role', async () => {
        const context = createMockExecutionContext({ sub: 'user-id' }, ['SUPER_ADMIN']);
        mockAuthService.checkUserRoles.mockResolvedValue(true);

        const result = await guard.canActivate(context);

        expect(result).toBe(true);
        expect(mockAuthService.checkUserRoles).toHaveBeenCalledWith('user-id', ['SUPER_ADMIN']);
    });

    it('✓ should deny access and log escalation attempt if user lacks required role', async () => {
        const context = createMockExecutionContext({ sub: 'user-id' }, ['SUPER_ADMIN']);
        mockAuthService.checkUserRoles.mockResolvedValue(false);

        await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
        expect(mockAuthService.logEscalationAttempt).toHaveBeenCalledWith(
            'user-id',
            'SUPER_ADMIN',
            '127.0.0.1',
            'test-agent'
        );
    });

    it('✓ should return false if no user is authenticated', async () => {
        const context = createMockExecutionContext(undefined, ['SUPER_ADMIN']);
        const result = await guard.canActivate(context);
        expect(result).toBe(false);
    });
});
