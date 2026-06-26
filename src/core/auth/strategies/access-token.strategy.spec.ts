import { Test, TestingModule } from '@nestjs/testing';
import { AccessTokenStrategy } from './access-token.strategy';
import { ConfigService } from '@nestjs/config';
import { UserRepository } from '../repositories/user.repository';
import { SessionRepository } from '../repositories/session.repository';
import { RedisService } from '../../database-connections/redis/redis.service';
import { UnauthorizedException } from '@nestjs/common';
import { User } from '../entities/user.entity';
import { UserSession } from '../entities/user-session.entity';
import { SessionStatus } from '../enums/session-status.enum';

describe('AccessTokenStrategy', () => {
    let strategy: AccessTokenStrategy;
    let mockUserRepo: any;
    let mockSessionRepo: any;
    let mockRedisService: any;
    let mockConfigService: any;

    beforeEach(async () => {
        mockUserRepo = {
            findById: jest.fn(),
        };

        mockSessionRepo = {
            findById: jest.fn(),
        };

        mockRedisService = {
            get: jest.fn(),
            set: jest.fn(),
        };

        mockConfigService = {
            get: jest.fn().mockImplementation((key: string) => {
                if (key === 'jwt.secret') return 'test-secret';
                return null;
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AccessTokenStrategy,
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: SessionRepository, useValue: mockSessionRepo },
                { provide: RedisService, useValue: mockRedisService },
                { provide: ConfigService, useValue: mockConfigService },
            ],
        }).compile();

        strategy = module.get<AccessTokenStrategy>(AccessTokenStrategy);
    });

    it('should be defined', () => {
        expect(strategy).toBeDefined();
    });

    describe('validate', () => {
        const payload = {
            sub: 'user-uuid',
            email: 'test@example.com',
            roles: ['ADMIN'],
            sessionId: 'session-uuid',
            userType: 'INTERNAL',
        };

        it('should resolve and return payload if user and session are active', async () => {
            mockRedisService.get.mockResolvedValue(SessionStatus.ACTIVE);
            mockUserRepo.findById.mockResolvedValue({ id: 'user-uuid' } as User);

            const result = await strategy.validate(payload);

            expect(result).toEqual(payload);
            expect(mockUserRepo.findById).toHaveBeenCalledWith('user-uuid');
        });

        it('should query DB and cache status if session is not in Redis', async () => {
            mockRedisService.get.mockResolvedValue(null);
            mockSessionRepo.findById.mockResolvedValue({ id: 'session-uuid', status: SessionStatus.ACTIVE } as UserSession);
            mockUserRepo.findById.mockResolvedValue({ id: 'user-uuid' } as User);

            const result = await strategy.validate(payload);

            expect(result).toEqual(payload);
            expect(mockSessionRepo.findById).toHaveBeenCalledWith('session-uuid');
            expect(mockRedisService.set).toHaveBeenCalledWith('re_platform:session:session-uuid', SessionStatus.ACTIVE, 900);
        });

        it('should throw UnauthorizedException if session is revoked in Redis', async () => {
            mockRedisService.get.mockResolvedValue(SessionStatus.REVOKED);

            await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);
        });

        it('should throw UnauthorizedException if session is revoked in DB', async () => {
            mockRedisService.get.mockResolvedValue(null);
            mockSessionRepo.findById.mockResolvedValue({ id: 'session-uuid', status: SessionStatus.REVOKED } as UserSession);

            await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);
            expect(mockRedisService.set).toHaveBeenCalledWith('re_platform:session:session-uuid', SessionStatus.REVOKED, 604800);
        });

        it('should throw UnauthorizedException if user does not exist', async () => {
            mockRedisService.get.mockResolvedValue(SessionStatus.ACTIVE);
            mockUserRepo.findById.mockResolvedValue(null);

            await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);
        });
    });
});
