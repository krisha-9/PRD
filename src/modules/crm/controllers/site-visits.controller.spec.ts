import { Test, TestingModule } from '@nestjs/testing';
import { SiteVisitsController } from './site-visits.controller';
import { SiteVisitsService } from '../services/site-visits.service';
import { CreateSiteVisitDto } from '../dto/create-site-visit.dto';
import { UpdateSiteVisitDto } from '../dto/update-site-visit.dto';
import { SiteVisitSearchDto } from '../dto/site-visit-search.dto';
import { CompleteSiteVisitDto } from '../dto/complete-site-visit.dto';
import { RescheduleSiteVisitDto } from '../dto/reschedule-site-visit.dto';
import { SiteVisitFeedback } from '../enums/site-visit-feedback.enum';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';
import { SiteVisit } from '../entities/site-visit.entity';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('SiteVisitsController', () => {
    let controller: SiteVisitsController;
    let mockSiteVisitsService: any;

    beforeEach(async () => {
        mockSiteVisitsService = {
            scheduleVisit: jest.fn(),
            searchVisits: jest.fn(),
            getVisit: jest.fn(),
            updateVisit: jest.fn(),
            confirmVisit: jest.fn(),
            completeVisit: jest.fn(),
            cancelVisit: jest.fn(),
            rescheduleVisit: jest.fn(),
            markNoShow: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [SiteVisitsController],
            providers: [
                { provide: SiteVisitsService, useValue: mockSiteVisitsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<SiteVisitsController>(SiteVisitsController);
    });

    const mockRequest = {
        user: {
            sub: 'user-uuid',
        },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ scheduleVisit', async () => {
        const dto: CreateSiteVisitDto = {
            leadId: 'lead-uuid',
            assignedUserId: 'agent-uuid',
            visitDate: new Date(),
            projectId: 'proj-uuid',
            customerRemarks: 'Remarks',
        };
        const mockVisit = { id: 'sv-uuid', ...dto } as unknown as SiteVisit;
        mockSiteVisitsService.scheduleVisit.mockResolvedValue(mockVisit);

        const result = await controller.scheduleVisit(dto, mockRequest);

        expect(mockSiteVisitsService.scheduleVisit).toHaveBeenCalledWith(dto, 'user-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ search', async () => {
        const filters: SiteVisitSearchDto = { leadId: 'lead-uuid', page: 1, limit: 10 };
        mockSiteVisitsService.searchVisits.mockResolvedValue({ items: [], total: 0 });

        const result = await controller.search(filters);

        expect(mockSiteVisitsService.searchVisits).toHaveBeenCalledWith(filters);
        expect(result).toEqual({ items: [], total: 0 });
    });

    it('✓ getOne', async () => {
        const mockVisit = { id: 'sv-uuid' } as SiteVisit;
        mockSiteVisitsService.getVisit.mockResolvedValue(mockVisit);

        const result = await controller.getOne('sv-uuid');

        expect(mockSiteVisitsService.getVisit).toHaveBeenCalledWith('sv-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ update', async () => {
        const dto: UpdateSiteVisitDto = { customerRemarks: 'Updated Remarks' };
        const mockVisit = { id: 'sv-uuid', customerRemarks: 'Updated Remarks' } as SiteVisit;
        mockSiteVisitsService.updateVisit.mockResolvedValue(mockVisit);

        const result = await controller.update('sv-uuid', dto, mockRequest);

        expect(mockSiteVisitsService.updateVisit).toHaveBeenCalledWith('sv-uuid', dto, 'user-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ confirm', async () => {
        const mockVisit = { id: 'sv-uuid', status: SiteVisitStatus.CONFIRMED } as SiteVisit;
        mockSiteVisitsService.confirmVisit.mockResolvedValue(mockVisit);

        const result = await controller.confirm('sv-uuid', mockRequest);

        expect(mockSiteVisitsService.confirmVisit).toHaveBeenCalledWith('sv-uuid', 'user-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ complete', async () => {
        const dto: CompleteSiteVisitDto = { feedback: SiteVisitFeedback.INTERESTED, attended: true };
        const mockVisit = { id: 'sv-uuid', status: SiteVisitStatus.COMPLETED, feedback: SiteVisitFeedback.INTERESTED } as SiteVisit;
        mockSiteVisitsService.completeVisit.mockResolvedValue(mockVisit);

        const result = await controller.complete('sv-uuid', dto, mockRequest);

        expect(mockSiteVisitsService.completeVisit).toHaveBeenCalledWith('sv-uuid', dto, 'user-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ cancel', async () => {
        const mockVisit = { id: 'sv-uuid', status: SiteVisitStatus.CANCELLED } as SiteVisit;
        mockSiteVisitsService.cancelVisit.mockResolvedValue(mockVisit);

        const result = await controller.cancel('sv-uuid', mockRequest);

        expect(mockSiteVisitsService.cancelVisit).toHaveBeenCalledWith('sv-uuid', 'user-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ reschedule', async () => {
        const dto: RescheduleSiteVisitDto = { visitDate: new Date() };
        const mockVisit = { id: 'sv-uuid', status: SiteVisitStatus.SCHEDULED, visitDate: dto.visitDate } as SiteVisit;
        mockSiteVisitsService.rescheduleVisit.mockResolvedValue(mockVisit);

        const result = await controller.reschedule('sv-uuid', dto, mockRequest);

        expect(mockSiteVisitsService.rescheduleVisit).toHaveBeenCalledWith('sv-uuid', dto.visitDate, 'user-uuid');
        expect(result).toEqual(mockVisit);
    });

    it('✓ noShow', async () => {
        const mockVisit = { id: 'sv-uuid', status: SiteVisitStatus.NO_SHOW } as SiteVisit;
        mockSiteVisitsService.markNoShow.mockResolvedValue(mockVisit);

        const result = await controller.noShow('sv-uuid', mockRequest);

        expect(mockSiteVisitsService.markNoShow).toHaveBeenCalledWith('sv-uuid', 'user-uuid');
        expect(result).toEqual(mockVisit);
    });
});
