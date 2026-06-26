import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UserRepository } from '../repositories/user.repository';
import { SessionRepository } from '../repositories/session.repository';
import { RefreshTokenRepository } from '../repositories/refresh-token.repository';
import { TokenService } from './token.service';
import { SessionsService } from './sessions.service';
import { User } from '../entities/user.entity';
import { UserSession } from '../entities/user-session.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
    let service: AuthService;
    let mockUserRepo: any;
    let mockSessionRepo: any;
    let mockRefreshTokenRepo: any;
    let mockTokenService: any;
    let mockSessionsService: any;

    beforeEach(async () => {
        mockUserRepo = {
            getQueryBuilder: jest.fn(),
            findUserWithRoles: jest.fn(),
        };
        mockSessionRepo = {
            save: jest.fn(),
        };
        mockRefreshTokenRepo = {
            save: jest.fn(),
            revokeAllForUser: jest.fn(),
        };
        mockTokenService = {
            generateAccessToken: jest.fn(),
            generateRefreshToken: jest.fn(),
            saveRefreshTokenHash: jest.fn(),
            verifyRefreshToken: jest.fn(),
            rotateRefreshToken: jest.fn(),
        };
        mockSessionsService = {
            revokeSession: jest.fn(),
            revokeAllSessions: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthService,
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: SessionRepository, useValue: mockSessionRepo },
                { provide: RefreshTokenRepository, useValue: mockRefreshTokenRepo },
                { provide: TokenService, useValue: mockTokenService },
                { provide: SessionsService, useValue: mockSessionsService },
            ],
        }).compile();

        service = module.get<AuthService>(AuthService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('login', () => {
        it('✓ bcrypt password verification & successful login', async () => {
            const password = 'Password123!';
            const passwordHash = await bcrypt.hash(password, 12); // pre-hash with 12 rounds
            const user = { id: 'user-uuid', email: 'test@example.com', passwordHash } as User;

            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(user),
            };
            mockUserRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);
            mockUserRepo.findUserWithRoles.mockResolvedValue(user);

            const session = { id: 'session-uuid' } as UserSession;
            mockSessionRepo.save.mockResolvedValue(session);

            mockTokenService.generateAccessToken.mockResolvedValue('access-token-string');
            mockTokenService.generateRefreshToken.mockResolvedValue('refresh-token-string');

            const result = await service.login('test@example.com', password, '127.0.0.1', 'Mozilla');

            expect(result).toEqual({
                accessToken: 'access-token-string',
                refreshToken: 'refresh-token-string',
            });
            expect(mockSessionRepo.save).toHaveBeenCalled();
            expect(mockTokenService.saveRefreshTokenHash).toHaveBeenCalled();
        });

        it('should throw UnauthorizedException on invalid password', async () => {
            const passwordHash = await bcrypt.hash('correct-password', 12);
            const user = { id: 'user-uuid', email: 'test@example.com', passwordHash } as User;

            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(user),
            };
            mockUserRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            await expect(service.login('test@example.com', 'wrong-password')).rejects.toThrow(UnauthorizedException);
        });
    });

    describe('refresh', () => {
        it('✓ Token rotation', async () => {
            mockTokenService.rotateRefreshToken.mockResolvedValue({
                accessToken: 'new-access-token',
                refreshToken: 'new-refresh-token',
            });

            const result = await service.refresh('old-refresh-token', '127.0.0.1', 'Mozilla');

            expect(result).toEqual({
                accessToken: 'new-access-token',
                refreshToken: 'new-refresh-token',
            });
            expect(mockTokenService.rotateRefreshToken).toHaveBeenCalledWith('old-refresh-token', 'Mozilla', '127.0.0.1');
        });
    });

    describe('logout', () => {
        it('✓ Session revocation', async () => {
            const token = 'refresh-token';
            const mockRecord = { id: 'record-uuid', isRevoked: false } as RefreshToken;
            const mockPayload = { sub: 'user-uuid', sessionId: 'session-uuid' };
            mockTokenService.verifyRefreshToken.mockResolvedValue({ record: mockRecord, payload: mockPayload });

            await service.logout(token);

            expect(mockRecord.isRevoked).toBe(true);
            expect(mockRefreshTokenRepo.save).toHaveBeenCalledWith(mockRecord);
            expect(mockSessionsService.revokeSession).toHaveBeenCalledWith('session-uuid', 'LOGOUT');
        });
    });

    describe('logoutAll', () => {
        it('should revoke all sessions and refresh tokens', async () => {
            const userId = 'user-uuid';

            await service.logoutAll(userId);

            expect(mockSessionsService.revokeAllSessions).toHaveBeenCalledWith(userId, 'GLOBAL_LOGOUT');
            expect(mockRefreshTokenRepo.revokeAllForUser).toHaveBeenCalledWith(userId);
        });
    });
});
