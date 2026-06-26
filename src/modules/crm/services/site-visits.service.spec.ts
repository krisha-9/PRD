import { Test, TestingModule } from '@nestjs/testing';
import { SiteVisitsService } from './site-visits.service';
import { SiteVisitRepository } from '../repositories/site-visit.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';
import { SiteVisitFeedback } from '../enums/site-visit-feedback.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { SiteVisit } from '../entities/site-visit.entity';
import { Lead } from '../entities/lead.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('SiteVisitsService', () => {
    let service: SiteVisitsService;
    let mockSiteVisitRepo: any;
    let mockLeadRepo: any;
    let mockUserRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockSiteVisitRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            findUpcomingVisits: jest.fn(),
            findByLead: jest.fn(),
            paginate: jest.fn(),
        };
        mockLeadRepo = {
            findById: jest.fn(),
            save: jest.fn(),
        };
        mockUserRepo = {
            findById: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                SiteVisitsService,
                { provide: SiteVisitRepository, useValue: mockSiteVisitRepo },
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<SiteVisitsService>(SiteVisitsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('scheduleVisit', () => {
        it('✓ should schedule site visit and transition lead status', async () => {
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1', status: LeadStatus.INTERESTED } as Lead);
            mockUserRepo.findById.mockResolvedValue({ id: 'user-1' });
            mockSiteVisitRepo.save.mockImplementation((sv) => Promise.resolve({ id: 'sv-1', ...sv }));

            const dto = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                visitDate: new Date(),
                projectId: 'proj-1',
                customerRemarks: 'Looking for 3BHK',
            };

            const result = await service.scheduleVisit(dto, 'creator-1');

            expect(result.id).toBe('sv-1');
            expect(result.status).toBe(SiteVisitStatus.SCHEDULED);
            expect(mockLeadRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ status: LeadStatus.SITE_VISIT_SCHEDULED })
            );
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SITE_VISIT_SCHEDULED' })
            );
        });

        it('✓ should throw NotFoundException if lead does not exist', async () => {
            mockLeadRepo.findById.mockResolvedValue(null);
            const dto = { leadId: 'lead-1', assignedUserId: 'user-1', visitDate: new Date() };

            await expect(service.scheduleVisit(dto, 'creator-1')).rejects.toThrow(NotFoundException);
        });
    });

    describe('confirmVisit', () => {
        it('✓ should transition SCHEDULED visit to CONFIRMED', async () => {
            const existing = { id: 'sv-1', leadId: 'lead-1', status: SiteVisitStatus.SCHEDULED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);
            mockSiteVisitRepo.save.mockImplementation((sv) => Promise.resolve(sv));

            const result = await service.confirmVisit('sv-1', 'user-1');

            expect(result.status).toBe(SiteVisitStatus.CONFIRMED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SITE_VISIT_CONFIRMED' })
            );
        });

        it('✓ should throw BadRequestException if not SCHEDULED', async () => {
            const existing = { id: 'sv-1', status: SiteVisitStatus.CONFIRMED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);

            await expect(service.confirmVisit('sv-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('completeVisit', () => {
        it('✓ should complete CONFIRMED visit with feedback and transition lead status', async () => {
            const existing = { id: 'sv-1', leadId: 'lead-1', status: SiteVisitStatus.CONFIRMED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);
            mockSiteVisitRepo.save.mockImplementation((sv) => Promise.resolve(sv));
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1', status: LeadStatus.SITE_VISIT_SCHEDULED } as Lead);

            const dto = {
                feedback: SiteVisitFeedback.VERY_INTERESTED,
                salesRemarks: 'Client loved the layout',
                attended: true,
            };

            const result = await service.completeVisit('sv-1', dto, 'user-1');

            expect(result.status).toBe(SiteVisitStatus.COMPLETED);
            expect(result.feedback).toBe(SiteVisitFeedback.VERY_INTERESTED);
            expect(result.completedAt).toBeDefined();
            expect(mockLeadRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ status: LeadStatus.SITE_VISIT_COMPLETED })
            );
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SITE_VISIT_COMPLETED' })
            );
        });

        it('✓ should throw BadRequestException if visit is not CONFIRMED', async () => {
            const existing = { id: 'sv-1', status: SiteVisitStatus.SCHEDULED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);

            const dto = { feedback: SiteVisitFeedback.INTERESTED, attended: true };
            await expect(service.completeVisit('sv-1', dto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('cancelVisit', () => {
        it('✓ should transition non-terminal visit to CANCELLED', async () => {
            const existing = { id: 'sv-1', leadId: 'lead-1', status: SiteVisitStatus.CONFIRMED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);
            mockSiteVisitRepo.save.mockImplementation((sv) => Promise.resolve(sv));

            const result = await service.cancelVisit('sv-1', 'user-1');

            expect(result.status).toBe(SiteVisitStatus.CANCELLED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SITE_VISIT_CANCELLED' })
            );
        });

        it('✓ should throw BadRequestException if visit is already terminal', async () => {
            const existing = { id: 'sv-1', status: SiteVisitStatus.COMPLETED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);

            await expect(service.cancelVisit('sv-1', 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('rescheduleVisit', () => {
        it('✓ should update visitDate and reset status to SCHEDULED', async () => {
            const existing = { id: 'sv-1', leadId: 'lead-1', status: SiteVisitStatus.CONFIRMED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);
            mockSiteVisitRepo.save.mockImplementation((sv) => Promise.resolve(sv));

            const newTime = new Date(Date.now() + 86400000);
            const result = await service.rescheduleVisit('sv-1', newTime, 'user-1');

            expect(result.status).toBe(SiteVisitStatus.SCHEDULED);
            expect(result.visitDate).toEqual(newTime);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SITE_VISIT_RESCHEDULED' })
            );
        });
    });

    describe('markNoShow', () => {
        it('✓ should transition non-terminal visit to NO_SHOW', async () => {
            const existing = { id: 'sv-1', leadId: 'lead-1', status: SiteVisitStatus.CONFIRMED } as SiteVisit;
            mockSiteVisitRepo.findById.mockResolvedValue(existing);
            mockSiteVisitRepo.save.mockImplementation((sv) => Promise.resolve(sv));

            const result = await service.markNoShow('sv-1', 'user-1');

            expect(result.status).toBe(SiteVisitStatus.NO_SHOW);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'SITE_VISIT_NO_SHOW' })
            );
        });
    });
});
