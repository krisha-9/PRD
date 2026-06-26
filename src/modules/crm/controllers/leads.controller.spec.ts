import { Test, TestingModule } from '@nestjs/testing';
import { LeadsController } from './leads.controller';
import { LeadsService } from '../services/leads.service';
import { CreateLeadDto } from '../dto/create-lead.dto';
import { LeadSource } from '../enums/lead-source.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { Lead } from '../entities/lead.entity';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('LeadsController', () => {
    let controller: LeadsController;
    let mockLeadsService: any;

    beforeEach(async () => {
        mockLeadsService = {
            createLead: jest.fn(),
            searchLeads: jest.fn(),
            getLead: jest.fn(),
            updateLead: jest.fn(),
            deleteLead: jest.fn(),
            changeLeadStatus: jest.fn(),
            addLeadNote: jest.fn(),
            getLeadNotes: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [LeadsController],
            providers: [
                { provide: LeadsService, useValue: mockLeadsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<LeadsController>(LeadsController);
    });

    const mockRequest = {
        user: {
            sub: 'user-uuid',
        },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ createLead', async () => {
        const dto: CreateLeadDto = {
            firstName: 'Jane',
            email: 'jane@example.com',
            phone: '555-5678',
            source: LeadSource.WEBSITE,
        };
        const mockLead = { id: 'lead-uuid', ...dto } as Lead;
        mockLeadsService.createLead.mockResolvedValue(mockLead);

        const result = await controller.createLead(dto, mockRequest);

        expect(mockLeadsService.createLead).toHaveBeenCalledWith(dto, 'user-uuid');
        expect(result).toEqual(mockLead);
    });

    it('✓ searchLeads', async () => {
        const filters = { email: 'jane@example.com', page: 1, limit: 10 };
        mockLeadsService.searchLeads.mockResolvedValue({ items: [], total: 0 });

        const result = await controller.searchLeads(filters);

        expect(mockLeadsService.searchLeads).toHaveBeenCalledWith(filters);
        expect(result).toEqual({ items: [], total: 0 });
    });

    it('✓ getLead', async () => {
        const mockLead = { id: 'lead-uuid' } as Lead;
        mockLeadsService.getLead.mockResolvedValue(mockLead);

        const result = await controller.getLead('lead-uuid');

        expect(mockLeadsService.getLead).toHaveBeenCalledWith('lead-uuid');
        expect(result).toEqual(mockLead);
    });

    it('✓ updateLead', async () => {
        const dto = { firstName: 'UpdatedName' };
        const mockLead = { id: 'lead-uuid', firstName: 'UpdatedName' } as Lead;
        mockLeadsService.updateLead.mockResolvedValue(mockLead);

        const result = await controller.updateLead('lead-uuid', dto, mockRequest);

        expect(mockLeadsService.updateLead).toHaveBeenCalledWith('lead-uuid', dto, 'user-uuid');
        expect(result).toEqual(mockLead);
    });

    it('✓ deleteLead', async () => {
        mockLeadsService.deleteLead.mockResolvedValue(undefined);

        await controller.deleteLead('lead-uuid', mockRequest);

        expect(mockLeadsService.deleteLead).toHaveBeenCalledWith('lead-uuid', 'user-uuid');
    });

    it('✓ changeStatus', async () => {
        const mockLead = { id: 'lead-uuid', status: LeadStatus.ASSIGNED } as Lead;
        mockLeadsService.changeLeadStatus.mockResolvedValue(mockLead);

        const result = await controller.changeStatus('lead-uuid', LeadStatus.ASSIGNED, mockRequest);

        expect(mockLeadsService.changeLeadStatus).toHaveBeenCalledWith('lead-uuid', LeadStatus.ASSIGNED, 'user-uuid');
        expect(result).toEqual(mockLead);
    });

    it('✓ addNote', async () => {
        const mockNote = { id: 'note-uuid', leadId: 'lead-uuid', note: 'Called' };
        mockLeadsService.addLeadNote.mockResolvedValue(mockNote);

        const result = await controller.addNote('lead-uuid', 'Called', mockRequest);

        expect(mockLeadsService.addLeadNote).toHaveBeenCalledWith('lead-uuid', 'Called', 'user-uuid');
        expect(result).toEqual(mockNote);
    });

    it('✓ getNotes', async () => {
        mockLeadsService.getLeadNotes.mockResolvedValue([]);

        const result = await controller.getNotes('lead-uuid');

        expect(mockLeadsService.getLeadNotes).toHaveBeenCalledWith('lead-uuid');
        expect(result).toEqual([]);
    });
});
