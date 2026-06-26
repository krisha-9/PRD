import { Test, TestingModule } from '@nestjs/testing';
import { SessionsService } from './sessions.service';
import { SessionRepository } from '../repositories/session.repository';
import { RedisService } from '../../database-connections/redis/redis.service';
import { UserSession } from '../entities/user-session.entity';
import { SessionStatus } from '../enums/session-status.enum';
import { NotFoundException } from '@nestjs/common';

describe('SessionsService', () => {
    let service: SessionsService;
    let mockSessionRepo: any;
    let mockRedisService: any;

    beforeEach(async () => {
        mockSessionRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
        };

        mockRedisService = {
            set: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                SessionsService,
                { provide: SessionRepository, useValue: mockSessionRepo },
                { provide: RedisService, useValue: mockRedisService },
            ],
        }).compile();

        service = module.get<SessionsService>(SessionsService);
    });

    describe('revokeSession', () => {
        it('✓ revoke single session', async () => {
            const sessionId = 'session-uuid';
            const mockSession = {
                id: sessionId,
                status: SessionStatus.ACTIVE,
            } as UserSession;

            mockSessionRepo.findById.mockResolvedValue(mockSession);
            mockSessionRepo.save.mockImplementation((s) => Promise.resolve(s));

            await service.revokeSession(sessionId, 'admin-uuid');

            expect(mockSession.status).toBe(SessionStatus.REVOKED);
            expect(mockSession.revokedAt).toBeDefined();
            expect(mockSession.revokedBy).toBe('admin-uuid');
            expect(mockSessionRepo.save).toHaveBeenCalledWith(mockSession);
        });

        it('should throw NotFoundException if session not found', async () => {
            mockSessionRepo.findById.mockResolvedValue(null);

            await expect(service.revokeSession('invalid-uuid')).rejects.toThrow(NotFoundException);
        });
    });

    describe('revokeAllSessions', () => {
        it('✓ revoke all sessions', async () => {
            const userId = 'user-uuid';
            const mockSessions = [
                { id: 'session-1', status: SessionStatus.ACTIVE },
                { id: 'session-2', status: SessionStatus.ACTIVE },
            ] as UserSession[];

            const mockQueryBuilder = {
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue(mockSessions),
            };

            mockSessionRepo.getQueryBuilder.mockReturnValue(mockQueryBuilder);
            mockSessionRepo.save.mockImplementation((s) => Promise.resolve(s));

            await service.revokeAllSessions(userId, 'admin-uuid');

            expect(mockSessions[0].status).toBe(SessionStatus.REVOKED);
            expect(mockSessions[0].revokedAt).toBeDefined();
            expect(mockSessions[0].revokedBy).toBe('admin-uuid');
            expect(mockSessions[1].status).toBe(SessionStatus.REVOKED);
            expect(mockSessions[1].revokedAt).toBeDefined();
            expect(mockSessions[1].revokedBy).toBe('admin-uuid');
            expect(mockSessionRepo.save).toHaveBeenCalledTimes(2);
        });
    });
});
