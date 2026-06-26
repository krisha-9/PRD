import { Test, TestingModule } from '@nestjs/testing';
import { FinancialSecurityService } from './financial-security.service';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { FinancialSecurityLogRepository } from '../repositories/financial-security-log.repository';
import { SessionsService } from '../../../core/auth/services/sessions.service';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { User } from '../../../core/auth/entities/user.entity';
import { FinancialSecurityStatus } from '../../../core/auth/enums/financial-security-status.enum';
import { FinancialSecurityEvent } from '../enums/financial-security-event.enum';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

describe('FinancialSecurityService', () => {
    let service: FinancialSecurityService;
    let mockUserRepo: any;
    let mockSecurityLogRepo: any;
    let mockSessionsService: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockUserRepo = {
            findById: jest.fn(),
            save: jest.fn(),
        };

        mockSecurityLogRepo = {
            save: jest.fn(),
            getQueryBuilder: jest.fn(),
        };

        mockSessionsService = {
            revokeAllSessions: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                FinancialSecurityService,
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: FinancialSecurityLogRepository, useValue: mockSecurityLogRepo },
                { provide: SessionsService, useValue: mockSessionsService },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<FinancialSecurityService>(FinancialSecurityService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('validateSecurityPassword', () => {
        it('✓ should grant access on correct password', async () => {
            const hash = await bcrypt.hash('secret-pass', 10);
            const user = {
                id: 'user-1',
                financialSecurityStatus: FinancialSecurityStatus.ACTIVE,
                financialSecurityPasswordHash: hash,
            } as User;

            mockUserRepo.findById.mockResolvedValue(user);
            mockSecurityLogRepo.save.mockImplementation((l) => Promise.resolve(l));

            const result = await service.validateSecurityPassword('user-1', 'secret-pass', '127.0.0.1', 'device-info');

            expect(result).toBe(true);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'FINANCIAL_ACCESS_GRANTED' })
            );
        });

        it('✓ should lock account and revoke sessions after 2 failures in rolling 15m window', async () => {
            const hash = await bcrypt.hash('secret-pass', 10);
            const user = {
                id: 'user-1',
                financialSecurityStatus: FinancialSecurityStatus.ACTIVE,
                financialSecurityPasswordHash: hash,
            } as User;

            mockUserRepo.findById.mockResolvedValue(user);
            mockSecurityLogRepo.save.mockImplementation((l) => Promise.resolve(l));

            // Mock rolling window failures count to be >= 2 (1 previous + current)
            mockSecurityLogRepo.getQueryBuilder.mockReturnValue({
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getCount: jest.fn().mockResolvedValue(2),
            });

            await expect(
                service.validateSecurityPassword('user-1', 'wrong-pass', '127.0.0.1', 'device-info')
            ).rejects.toThrow(ForbiddenException);

            expect(user.financialSecurityStatus).toBe(FinancialSecurityStatus.LOCKED);
            expect(user.financialSecurityLockedUntil).toBeDefined();
            expect(mockSessionsService.revokeAllSessions).toHaveBeenCalledWith('user-1', 'FINANCIAL_SECURITY_BREACH');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SECURITY_BREACH' })
            );
        });

        it('✓ should block validation if account is locked and lock time is active', async () => {
            const lockedUntil = new Date(Date.now() + 10 * 60 * 1000); // locked for 10 more minutes
            const user = {
                id: 'user-1',
                financialSecurityStatus: FinancialSecurityStatus.LOCKED,
                financialSecurityLockedUntil: lockedUntil,
            } as User;

            mockUserRepo.findById.mockResolvedValue(user);

            await expect(
                service.validateSecurityPassword('user-1', 'any-pass', '127.0.0.1', 'device-info')
            ).rejects.toThrow(ForbiddenException);
        });
    });
});
