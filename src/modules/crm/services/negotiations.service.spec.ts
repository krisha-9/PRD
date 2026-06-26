import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NegotiationsService } from './negotiations.service';
import { NegotiationRepository } from '../repositories/negotiation.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { UserRepository } from '../../../core/auth/repositories/user.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { NegotiationHistory } from '../entities/negotiation-history.entity';
import { Negotiation } from '../entities/negotiation.entity';
import { NegotiationStatus } from '../enums/negotiation-status.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { ConversionStatus } from '../enums/conversion-status.enum';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('NegotiationsService', () => {
    let service: NegotiationsService;
    let mockNegotiationRepo: any;
    let mockLeadRepo: any;
    let mockUserRepo: any;
    let mockAuditEventRepo: any;
    let mockHistoryRepo: any;

    beforeEach(async () => {
        mockNegotiationRepo = {
            findById: jest.fn(),
            save: jest.fn(),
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
        mockHistoryRepo = {
            save: jest.fn(),
            find: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                NegotiationsService,
                { provide: NegotiationRepository, useValue: mockNegotiationRepo },
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: UserRepository, useValue: mockUserRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                {
                    provide: getRepositoryToken(NegotiationHistory),
                    useValue: mockHistoryRepo,
                },
            ],
        }).compile();

        service = module.get<NegotiationsService>(NegotiationsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createNegotiation', () => {
        it('✓ should create negotiation and transition lead status to NEGOTIATION', async () => {
            mockLeadRepo.findById.mockResolvedValue({ id: 'lead-1', status: LeadStatus.NEW } as any);
            mockUserRepo.findById.mockResolvedValue({ id: 'user-1' } as any);
            mockNegotiationRepo.save.mockImplementation((n) => Promise.resolve({ id: 'n-1', ...n }));

            const dto = {
                leadId: 'lead-1',
                assignedUserId: 'user-1',
                expectedValue: 5000000,
                customerBudget: 4800000,
                notes: 'Interested',
            };

            const result = await service.createNegotiation(dto, 'user-1');

            expect(result.id).toBe('n-1');
            expect(result.status).toBe(NegotiationStatus.OPEN);
            expect(mockLeadRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    status: LeadStatus.NEGOTIATION,
                    conversionStatus: ConversionStatus.NEGOTIATION,
                })
            );
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'NEGOTIATION_CREATED' })
            );
        });
    });

    describe('updateNegotiation', () => {
        it('✓ should update and move status to IN_PROGRESS, and log history if offer changes', async () => {
            const existing = {
                id: 'n-1',
                leadId: 'lead-1',
                status: NegotiationStatus.OPEN,
                offeredValue: 4800000,
                discountPercentage: 0,
            } as Negotiation;
            mockNegotiationRepo.findById.mockResolvedValue(existing);
            mockNegotiationRepo.save.mockImplementation((n) => Promise.resolve(n));

            const dto = {
                offeredValue: 4500000,
                discountPercentage: 5,
                remarks: 'Lowered price',
            };

            const result = await service.updateNegotiation('n-1', dto, 'user-1');

            expect(result.status).toBe(NegotiationStatus.IN_PROGRESS);
            expect(result.offeredValue).toBe(4500000);
            expect(mockHistoryRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({
                    negotiationId: 'n-1',
                    oldOfferValue: 4800000,
                    newOfferValue: 4500000,
                    remarks: 'Lowered price',
                })
            );
        });

        it('✓ should throw BadRequestException if in terminal status', async () => {
            const existing = { id: 'n-1', status: NegotiationStatus.ACCEPTED } as Negotiation;
            mockNegotiationRepo.findById.mockResolvedValue(existing);

            await expect(
                service.updateNegotiation('n-1', { offeredValue: 4000000 }, 'user-1')
            ).rejects.toThrow(BadRequestException);
        });
    });

    describe('shareOffer', () => {
        it('✓ should transition IN_PROGRESS to OFFER_SHARED', async () => {
            const existing = { id: 'n-1', leadId: 'lead-1', status: NegotiationStatus.IN_PROGRESS } as Negotiation;
            mockNegotiationRepo.findById.mockResolvedValue(existing);
            mockNegotiationRepo.save.mockImplementation((n) => Promise.resolve(n));

            const result = await service.shareOffer('n-1', 'user-1');

            expect(result.status).toBe(NegotiationStatus.OFFER_SHARED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'OFFER_SHARED' })
            );
        });
    });

    describe('acceptOffer', () => {
        it('✓ should transition OFFER_SHARED to ACCEPTED', async () => {
            const existing = { id: 'n-1', leadId: 'lead-1', status: NegotiationStatus.OFFER_SHARED } as Negotiation;
            mockNegotiationRepo.findById.mockResolvedValue(existing);
            mockNegotiationRepo.save.mockImplementation((n) => Promise.resolve(n));

            const result = await service.acceptOffer('n-1', 'user-1');

            expect(result.status).toBe(NegotiationStatus.ACCEPTED);
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'OFFER_ACCEPTED' })
            );
        });
    });
});
