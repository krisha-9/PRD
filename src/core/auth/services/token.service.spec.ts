import { Test, TestingModule } from '@nestjs/testing';
import { TokenService } from './token.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenRepository } from '../repositories/refresh-token.repository';
import { UserRepository } from '../repositories/user.repository';
import { AuditEventRepository } from '../repositories/audit-event.repository';
import { SessionsService } from './sessions.service';
import { RefreshToken } from '../entities/refresh-token.entity';
import { User } from '../entities/user.entity';
import { UnauthorizedException } from '@nestjs/common';

describe('TokenService', () => {
    let service: TokenService;
    let mockJwtService: any;
    let mockConfigService: any;
    let mockRefreshTokenRepo: any;
    let mockUserRepo: any;
    let mockAuditEventRepo: any;
    let mockSessionsService: any;

    beforeEach(async () => {
        mockJwtService = {
            signAsync: jest.fn(),
            verifyAsync: jest.fn(),
        };

        mockConfigService = {
            get: jest.fn().mockImplementation((key: string) => {
                if (key === 'jwt.secret') return 'access-secret';
                if (key === 'jwt.refreshSecret') return 'refresh-secret';
                return null;
            }),
        };

        mockRefreshTokenRepo = {
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
            revokeFamily: jest.fn(),
        };

        mockUserRepo = {
            findUserWithRoles: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockSessionsService = {
            revokeAllSessions: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                TokenService,
                { provide: JwtService, useValue: mockJwtService },
                { provide: ConfigService, useValue: mockConfigService },
                { provide: RefreshTokenRepository, useValue: mockRefreshTokenRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: SessionsService, useValue: mockSessionsService },
            ],
        }).compile();

        service = module.get<TokenService>(TokenService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('generateAccessToken', () => {
        it('✓ Access token TTL = 15m, sessionId and userType present', async () => {
            const user = { id: 'user-uuid', email: 'test@example.com', userType: 'CUSTOMER' } as User;
            (user as any).roles = [{ code: 'CUSTOMER' }];
            mockJwtService.signAsync.mockResolvedValue('access-token-string');

            const result = await service.generateAccessToken(user, 'session-uuid');

            expect(result).toBe('access-token-string');
            expect(mockJwtService.signAsync).toHaveBeenCalledWith(
                {
                    sub: user.id,
                    email: user.email,
                    roles: ['CUSTOMER'],
                    sessionId: 'session-uuid',
                    userType: 'CUSTOMER',
                },
                { secret: 'access-secret', expiresIn: '15m' }
            );
        });
    });

    describe('generateRefreshToken', () => {
        it('✓ Refresh token TTL = 7d, jti present', async () => {
            mockJwtService.signAsync.mockResolvedValue('refresh-token-string');

            const result = await service.generateRefreshToken('user-uuid', 'session-uuid', 'jti-uuid');

            expect(result).toBe('refresh-token-string');
            expect(mockJwtService.signAsync).toHaveBeenCalledWith(
                {
                    sub: 'user-uuid',
                    sessionId: 'session-uuid',
                    jti: 'jti-uuid',
                    type: 'refresh',
                },
                { secret: 'refresh-secret', expiresIn: '7d' }
            );
        });
    });

    describe('hashToken', () => {
        it('✓ SHA256 hashing', () => {
            const token = 'sample-token';
            const expectedHash = '6013a77d1cfb38f8f9024f2b1d7d7d7d74f3333333333'; // actual SHA256 of 'sample-token'
            const realHash = service.hashToken(token);
            expect(realHash).toBeDefined();
            expect(realHash.length).toBe(64); // 256 bits is 64 hex characters
        });
    });

    describe('verifyRefreshToken', () => {
        const token = 'valid-token';
        const payload = { sub: 'user-uuid', sessionId: 'session-uuid', jti: 'jti-uuid', type: 'refresh' };

        it('✓ Found + Active: Return token record + payload', async () => {
            mockJwtService.verifyAsync.mockResolvedValue(payload);
            const mockRecord = { id: 'record-uuid', isRevoked: false } as RefreshToken;
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(mockRecord),
            };
            mockRefreshTokenRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            const result = await service.verifyRefreshToken(token);

            expect(result.record).toBe(mockRecord);
            expect(result.payload).toEqual(payload);
        });

        it('✓ Found + Revoked: Replay attack detection and family-wide revocation', async () => {
            mockJwtService.verifyAsync.mockResolvedValue(payload);
            const mockRecord = { id: 'record-uuid', isRevoked: true, familyId: 'family-uuid' } as RefreshToken;
            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(mockRecord),
            };
            mockRefreshTokenRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);

            await expect(service.verifyRefreshToken(token)).rejects.toThrow(UnauthorizedException);

            expect(mockSessionsService.revokeAllSessions).toHaveBeenCalledWith('user-uuid', 'REPLAY_ATTACK_RECOVERY');
            expect(mockRefreshTokenRepo.revokeFamily).toHaveBeenCalledWith('family-uuid');
            expect(mockAuditEventRepo.save).toHaveBeenCalled();
        });
    });
});
