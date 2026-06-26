import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, LessThan, In } from 'typeorm';
import { CustomerDocument } from '../entities/customer-document.entity';
import { DocumentStatus } from '../enums/document-status.enum';
import { Registration } from '../entities/registration.entity';
import { RegistrationStatus } from '../enums/registration-status.enum';
import { Possession } from '../entities/possession.entity';
import { PossessionStatus } from '../enums/possession-status.enum';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { AuditEventType } from '../../../core/auth/enums/audit-event-type.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class LegalWorkflowJob {
    private readonly logger = new Logger(LegalWorkflowJob.name);

    constructor(
        private readonly dataSource: DataSource,
        private readonly auditEventRepo: AuditEventRepository,
    ) {}

    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async runDailyWorkflowCheck() {
        this.logger.log('Starting daily legal workflow background checks...');
        const correlationId = uuidv4();

        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const now = new Date();

            // 1. Check Document Expiries
            const expiredDocs = await queryRunner.manager.find(CustomerDocument, {
                where: {
                    status: DocumentStatus.VERIFIED,
                    expiryDate: LessThan(now),
                },
            });

            if (expiredDocs.length > 0) {
                this.logger.log(`Found ${expiredDocs.length} expired documents. Updating statuses...`);
                for (const doc of expiredDocs) {
                    doc.status = DocumentStatus.EXPIRED;
                    await queryRunner.manager.save(CustomerDocument, doc);

                    // Log event
                    const auditEvent = {
                        eventType: AuditEventType.CRM_EVENT,
                        module: 'CRM',
                        action: 'DOCUMENT_AUTO_EXPIRED',
                        entityType: 'CustomerDocument',
                        entityId: doc.id,
                        metadata: {
                            documentId: doc.id,
                            documentName: doc.documentName,
                            expiryDate: doc.expiryDate?.toISOString(),
                            timestamp: new Date().toISOString(),
                        },
                        userId: 'SYSTEM',
                        correlationId,
                    };
                    await queryRunner.manager.save(auditEvent);
                }
            }

            // 2. Check Overdue Registration Schedules
            const overdueRegistrations = await queryRunner.manager.find(Registration, {
                where: {
                    status: RegistrationStatus.SCHEDULED,
                    scheduledDate: LessThan(now),
                },
            });

            if (overdueRegistrations.length > 0) {
                this.logger.warn(`Found ${overdueRegistrations.length} registrations past their scheduled date without completion.`);
                for (const reg of overdueRegistrations) {
                    const auditEvent = {
                        eventType: AuditEventType.CRM_EVENT,
                        module: 'CRM',
                        action: 'REGISTRATION_OVERDUE_ALERT',
                        entityType: 'Registration',
                        entityId: reg.id,
                        metadata: {
                            registrationId: reg.id,
                            scheduledDate: reg.scheduledDate?.toISOString(),
                            timestamp: new Date().toISOString(),
                        },
                        userId: 'SYSTEM',
                        correlationId,
                    };
                    await queryRunner.manager.save(auditEvent);
                }
            }

            // 3. Check Overdue Possession Schedules
            const overduePossessions = await queryRunner.manager.find(Possession, {
                where: {
                    status: PossessionStatus.SCHEDULED,
                    scheduledDate: LessThan(now),
                },
            });

            if (overduePossessions.length > 0) {
                this.logger.warn(`Found ${overduePossessions.length} possessions past their scheduled date without completion.`);
                for (const pos of overduePossessions) {
                    const auditEvent = {
                        eventType: AuditEventType.CRM_EVENT,
                        module: 'CRM',
                        action: 'POSSESSION_OVERDUE_ALERT',
                        entityType: 'Possession',
                        entityId: pos.id,
                        metadata: {
                            possessionId: pos.id,
                            scheduledDate: pos.scheduledDate?.toISOString(),
                            timestamp: new Date().toISOString(),
                        },
                        userId: 'SYSTEM',
                        correlationId,
                    };
                    await queryRunner.manager.save(auditEvent);
                }
            }

            await queryRunner.commitTransaction();
            this.logger.log('Daily legal workflow check completed successfully.');
        } catch (err) {
            this.logger.error(`Error executing daily legal workflow check: ${(err as any).message}`, (err as any).stack);
            await queryRunner.rollbackTransaction();
        } finally {
            await queryRunner.release();
        }
    }
}
