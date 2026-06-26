import { Injectable, ForbiddenException, BadRequestException } from '@nestjs/common';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { FinancialSecurityLogRepository } from '../repositories/financial-security-log.repository';
import { SessionsService } from '../../../core/auth/services/sessions.service';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { FinancialSecurityStatus } from '../../../core/auth/enums/financial-security-status.enum';
import { FinancialSecurityEvent } from '../enums/financial-security-event.enum';
import { FinancialSecurityLog } from '../entities/financial-security-log.entity';
import { User } from '../../../core/auth/entities/user.entity';
import { Between, MoreThanOrEqual } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FinancialSecurityService {
    constructor(
        private readonly userRepo: UserRepository,
        private readonly securityLogRepo: FinancialSecurityLogRepository,
        private readonly sessionsService: SessionsService,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    async validateSecurityPassword(
        userId: string,
        password: string,
        clientIp: string,
        deviceInfo: string,
    ): Promise<boolean> {
        const correlationId = uuidv4();
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw new BadRequestException('User not found');
        }

        // 1. Check Lockout/Suspension status
        const now = new Date();
        if (user.financialSecurityStatus === FinancialSecurityStatus.LOCKED) {
            if (user.financialSecurityLockedUntil && user.financialSecurityLockedUntil > now) {
                throw new ForbiddenException(`Financial access is temporarily locked until ${user.financialSecurityLockedUntil.toISOString()}`);
            } else {
                // Lock expired, reset status
                user.financialSecurityStatus = FinancialSecurityStatus.ACTIVE;
                user.financialSecurityLockedUntil = null;
                await this.userRepo.save(user);
            }
        } else if (user.financialSecurityStatus === FinancialSecurityStatus.SUSPENDED) {
            throw new ForbiddenException('Financial access is suspended. Please contact compliance.');
        }

        // Check if financial password is set
        if (!user.financialSecurityPasswordHash) {
            throw new BadRequestException('Financial security password is not set. Please set it first.');
        }

        // 2. Validate password
        const isCorrect = await bcrypt.compare(password, user.financialSecurityPasswordHash);

        if (isCorrect) {
            // Log success event
            await this.logSecurityEvent(
                userId,
                FinancialSecurityEvent.FINANCIAL_ACCESS_GRANTED,
                clientIp,
                deviceInfo,
                0,
                { message: 'Financial password successfully verified.' }
            );

            // Log append-only audit trail
            await this.logAuditEvent(
                userId,
                'FINANCIAL_ACCESS_GRANTED',
                user.id,
                correlationId,
                clientIp,
                deviceInfo
            );

            return true;
        } else {
            // 3. Handle Failure
            // Save failure log
            const failLog = await this.logSecurityEvent(
                userId,
                FinancialSecurityEvent.FINANCIAL_PASSWORD_FAILURE,
                clientIp,
                deviceInfo,
                1,
                { message: 'Incorrect financial password attempt.' }
            );

            // Log append-only audit trail
            await this.logAuditEvent(
                userId,
                'FINANCIAL_PASSWORD_FAILURE',
                user.id,
                correlationId,
                clientIp,
                deviceInfo
            );

            // Check rolling 15-minute window failures
            const fifteenMinsAgo = new Date(now.getTime() - 15 * 60 * 1000);
            
            const failures = await this.securityLogRepo.getQueryBuilder('log')
                .where('log.userId = :userId', { userId })
                .andWhere('log.eventType = :eventType', { eventType: FinancialSecurityEvent.FINANCIAL_PASSWORD_FAILURE })
                .andWhere('log.createdAt >= :fifteenMinsAgo', { fifteenMinsAgo })
                .getCount();

            if (failures >= 2) {
                // Trigger Lockout
                user.financialSecurityStatus = FinancialSecurityStatus.LOCKED;
                user.financialSecurityLockedUntil = new Date(now.getTime() + 30 * 60 * 1000); // Lock for 30 minutes
                await this.userRepo.save(user);

                // Log breach event
                await this.logSecurityEvent(
                    userId,
                    FinancialSecurityEvent.SECURITY_BREACH,
                    clientIp,
                    deviceInfo,
                    failures,
                    {
                        message: `Financial access locked due to ${failures} failures within 15 minutes.`,
                        lockedUntil: user.financialSecurityLockedUntil.toISOString(),
                    }
                );

                // Log append-only audit trail breach
                await this.logAuditEvent(
                    userId,
                    'SECURITY_BREACH',
                    user.id,
                    correlationId,
                    clientIp,
                    deviceInfo,
                    { failures, lockedUntil: user.financialSecurityLockedUntil.toISOString() }
                );

                // Revoke all active user sessions
                await this.sessionsService.revokeAllSessions(userId, 'FINANCIAL_SECURITY_BREACH');

                throw new ForbiddenException(`Financial access locked due to consecutive password failures. User sessions have been revoked.`);
            }

            return false;
        }
    }

    async setFinancialPassword(userId: string, newPassword: string): Promise<void> {
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw new BadRequestException('User not found');
        }

        const salt = await bcrypt.genSalt(10);
        user.financialSecurityPasswordHash = await bcrypt.hash(newPassword, salt);
        await this.userRepo.save(user);
    }

    private async logSecurityEvent(
        userId: string,
        eventType: FinancialSecurityEvent,
        ipAddress: string,
        deviceInfo: string,
        failureCount: number,
        metadata: Record<string, any> = {}
    ): Promise<FinancialSecurityLog> {
        const log = new FinancialSecurityLog();
        log.userId = userId;
        log.eventType = eventType;
        log.ipAddress = ipAddress;
        log.deviceInfo = deviceInfo;
        log.failureCount = failureCount;
        log.metadata = metadata;
        return this.securityLogRepo.save(log);
    }

    private async logAuditEvent(
        userId: string,
        action: string,
        entityId: string,
        correlationId: string,
        ipAddress?: string,
        userAgent?: string,
        metadata: Record<string, any> = {}
    ) {
        try {
            const auditEvent = {
                eventType: AuditEventType.SECURITY,
                module: 'FINANCE',
                action,
                entityType: 'User',
                entityId,
                metadata: {
                    ...metadata,
                    timestamp: new Date().toISOString(),
                },
                userId,
                correlationId,
                ipAddress,
                userAgent,
            };
            await this.auditEventRepo.save(auditEvent as any);
        } catch (err) {
            // Absorb errors silently
        }
    }
}
