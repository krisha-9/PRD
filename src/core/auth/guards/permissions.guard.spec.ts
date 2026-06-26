import { Test, TestingModule } from '@nestjs/testing';
import { PermissionsGuard } from './permissions.guard';
import { Reflector } from '@nestjs/core';
import { AuthorizationService } from '../services/authorization.service';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';

describe('PermissionsGuard', () => {
    let guard: PermissionsGuard;
    let mockReflector: any;
    let mockAuthService: any;

    beforeEach(async () => {
        mockReflector = {
            getAllAndOverride: jest.fn(),
        };
        mockAuthService = {
            cacheUserPermissions: jest.fn(),
            logAuthorizationFailure: jest.fn(),
            logEscalationAttempt: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PermissionsGuard,
                { provide: Reflector, useValue: mockReflector },
                { provide: AuthorizationService, useValue: mockAuthService },
            ],
        }).compile();

        guard = module.get<PermissionsGuard>(PermissionsGuard);
    });

    const createMockExecutionContext = (userPayload: any, permissionsMetadata: string[] | undefined, reqIp = '127.0.0.1', userAgent = 'test-agent'): ExecutionContext => {
        mockReflector.getAllAndOverride.mockReturnValue(permissionsMetadata);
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

    it('✓ should allow access if no permissions are required', async () => {
        const context = createMockExecutionContext({ sub: 'user-id' }, undefined);
        const result = await guard.canActivate(context);
        expect(result).toBe(true);
    });

    it('✓ should allow access if user has required permissions', async () => {
        const context = createMockExecutionContext({ sub: 'user-id' }, ['users:create', 'users:read']);
        mockAuthService.cacheUserPermissions.mockResolvedValue(['users:create', 'users:read', 'roles:read']);

        const result = await guard.canActivate(context);

        expect(result).toBe(true);
        expect(mockAuthService.cacheUserPermissions).toHaveBeenCalledWith('user-id');
    });

    it('✓ should deny access and log failures/escalations if user lacks permissions', async () => {
        const context = createMockExecutionContext({ sub: 'user-id' }, ['users:create', 'users:read']);
        mockAuthService.cacheUserPermissions.mockResolvedValue(['users:read']);

        await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);

        expect(mockAuthService.logAuthorizationFailure).toHaveBeenCalledWith(
            'user-id',
            'users',
            'create',
            '127.0.0.1',
            'test-agent'
        );
        expect(mockAuthService.logEscalationAttempt).toHaveBeenCalledWith(
            'user-id',
            'users:create',
            '127.0.0.1',
            'test-agent'
        );
    });

    it('✓ should return false if no user is authenticated', async () => {
        const context = createMockExecutionContext(undefined, ['users:create']);
        const result = await guard.canActivate(context);
        expect(result).toBe(false);
    });
});
