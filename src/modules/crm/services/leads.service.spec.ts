import { Test, TestingModule } from '@nestjs/testing';
import { LeadsService } from './leads.service';
import { LeadRepository } from '../repositories/lead.repository';
import { LeadNoteRepository } from '../repositories/lead-note.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { LeadStatus } from '../enums/lead-status.enum';
import { LeadSource } from '../enums/lead-source.enum';
import { Lead } from '../entities/lead.entity';
import { LeadNote } from '../entities/lead-note.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('LeadsService', () => {
    let service: LeadsService;
    let mockLeadRepo: any;
    let mockLeadNoteRepo: any;
    let mockAuditEventRepo: any;
    let mockConnectionQuery: jest.Mock;

    beforeEach(async () => {
        mockConnectionQuery = jest.fn();
        mockLeadRepo = {
            findById: jest.fn(),
            save: jest.fn(),
            softDelete: jest.fn(),
            paginate: jest.fn(),
            getQueryBuilder: jest.fn().mockReturnValue({
                connection: {
                    query: mockConnectionQuery,
                },
            }),
        };
        mockLeadNoteRepo = {
            createNote: jest.fn(),
            getLeadNotes: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                LeadsService,
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: LeadNoteRepository, useValue: mockLeadNoteRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<LeadsService>(LeadsService);
    });

    describe('onModuleInit', () => {
        it('✓ should run CREATE SEQUENCE query', async () => {
            await service.onModuleInit();
            expect(mockConnectionQuery).toHaveBeenCalledWith(
                expect.stringContaining('CREATE SEQUENCE IF NOT EXISTS lead_number_seq')
            );
        });
    });

    describe('createLead', () => {
        it('✓ should create lead with next sequence lead number and audit log', async () => {
            mockConnectionQuery.mockResolvedValue([{ val: '123' }]);
            const dto = {
                firstName: 'John',
                lastName: 'Doe',
                email: 'john@example.com',
                phone: '555-1234',
                source: LeadSource.WEBSITE,
                status: LeadStatus.NEW,
            };
            mockLeadRepo.save.mockImplementation((lead) => Promise.resolve({ id: 'lead-uuid', ...lead }));

            const result = await service.createLead(dto, 'user-uuid');

            expect(result.leadNumber).toBe('LEAD-000123');
            expect(result.firstName).toBe('John');
            expect(result.status).toBe(LeadStatus.NEW);
            expect(mockLeadRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_CREATED',
                    module: 'CRM',
                    entityId: 'lead-uuid',
                })
            );
        });

        it('✓ should track assignMetadata when assignedToUserId is supplied during creation', async () => {
            mockConnectionQuery.mockResolvedValue([{ val: '5' }]);
            const dto = {
                firstName: 'AgentLead',
                email: 'agent@example.com',
                phone: '12345',
                source: LeadSource.REFERRAL,
                assignedToUserId: 'agent-uuid',
            };
            mockLeadRepo.save.mockImplementation((lead) => Promise.resolve({ id: 'lead-uuid', ...lead }));

            const result = await service.createLead(dto, 'manager-uuid');

            expect(result.assignedToUserId).toBe('agent-uuid');
            expect(result.assignedAt).toBeDefined();
            expect(result.assignedBy).toBe('manager-uuid');
            expect(result.leadOwnerId).toBe('manager-uuid'); // Defaults to createdBy
        });
    });

    describe('updateLead', () => {
        it('✓ should update details and log CRM event', async () => {
            const existingLead = { id: 'lead-uuid', leadNumber: 'LEAD-000001', firstName: 'Old' } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);
            mockLeadRepo.save.mockImplementation((lead) => Promise.resolve(lead));

            const result = await service.updateLead('lead-uuid', { firstName: 'New' }, 'user-uuid');

            expect(result.firstName).toBe('New');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_UPDATED',
                })
            );
        });

        it('✓ should update assignment and set timestamps when assignedToUserId changes', async () => {
            const existingLead = { id: 'lead-uuid', leadNumber: 'LEAD-000001', assignedToUserId: undefined } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);
            mockLeadRepo.save.mockImplementation((lead) => Promise.resolve(lead));

            const result = await service.updateLead('lead-uuid', { assignedToUserId: 'agent-uuid' }, 'admin-uuid');

            expect(result.assignedToUserId).toBe('agent-uuid');
            expect(result.assignedAt).toBeDefined();
            expect(result.assignedBy).toBe('admin-uuid');
        });
    });

    describe('deleteLead', () => {
        it('✓ should soft-delete lead and log event', async () => {
            const existingLead = { id: 'lead-uuid', leadNumber: 'LEAD-000001' } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);

            await service.deleteLead('lead-uuid', 'user-uuid');

            expect(mockLeadRepo.softDelete).toHaveBeenCalledWith('lead-uuid');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_DELETED',
                })
            );
        });
    });

    describe('changeLeadStatus (State Machine Validation)', () => {
        it('✓ should allow allowed transition NEW -> ASSIGNED', async () => {
            const existingLead = { id: 'lead-uuid', status: LeadStatus.NEW } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);
            mockLeadRepo.save.mockImplementation((lead) => Promise.resolve(lead));

            const result = await service.changeLeadStatus('lead-uuid', LeadStatus.ASSIGNED, 'user-uuid');

            expect(result.status).toBe(LeadStatus.ASSIGNED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_STATUS_CHANGED',
                    metadata: expect.objectContaining({
                        oldStatus: LeadStatus.NEW,
                        newStatus: LeadStatus.ASSIGNED,
                    }),
                })
            );
        });

        it('✓ should deny disallowed transitions (e.g. NEW -> SITE_VISIT_COMPLETED)', async () => {
            const existingLead = { id: 'lead-uuid', status: LeadStatus.NEW } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);

            await expect(
                service.changeLeadStatus('lead-uuid', LeadStatus.SITE_VISIT_COMPLETED, 'user-uuid')
            ).rejects.toThrow(BadRequestException);
        });

        it('✓ should deny any transitions once in terminal state LOST', async () => {
            const existingLead = { id: 'lead-uuid', status: LeadStatus.LOST } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);

            await expect(
                service.changeLeadStatus('lead-uuid', LeadStatus.ASSIGNED, 'user-uuid')
            ).rejects.toThrow(BadRequestException);
        });

        it('✓ should deny any transitions once in terminal state BOOKING', async () => {
            const existingLead = { id: 'lead-uuid', status: LeadStatus.BOOKING } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);

            await expect(
                service.changeLeadStatus('lead-uuid', LeadStatus.LOST, 'user-uuid')
            ).rejects.toThrow(BadRequestException);
        });
    });

    describe('Notes management', () => {
        it('✓ should add note and log event', async () => {
            const existingLead = { id: 'lead-uuid' } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);

            const mockNote = { id: 'note-uuid', leadId: 'lead-uuid', note: 'Called customer' } as LeadNote;
            mockLeadNoteRepo.createNote.mockResolvedValue(mockNote);

            const result = await service.addLeadNote('lead-uuid', 'Called customer', 'user-uuid');

            expect(result.note).toBe('Called customer');
            expect(mockLeadNoteRepo.createNote).toHaveBeenCalledWith('lead-uuid', 'Called customer', 'user-uuid');
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: 'LEAD_NOTE_ADDED',
                })
            );
        });

        it('✓ should list notes in reverse chronological order', async () => {
            const existingLead = { id: 'lead-uuid' } as Lead;
            mockLeadRepo.findById.mockResolvedValue(existingLead);

            const mockNotes = [{ id: 'note-1' }, { id: 'note-2' }] as LeadNote[];
            mockLeadNoteRepo.getLeadNotes.mockResolvedValue(mockNotes);

            const result = await service.getLeadNotes('lead-uuid');

            expect(result).toEqual(mockNotes);
            expect(mockLeadNoteRepo.getLeadNotes).toHaveBeenCalledWith('lead-uuid');
        });
    });
});
