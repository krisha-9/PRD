import { Test, TestingModule } from '@nestjs/testing';
import { NegotiationsController } from './negotiations.controller';
import { NegotiationsService } from '../services/negotiations.service';
import { CreateNegotiationDto } from '../dto/create-negotiation.dto';
import { UpdateNegotiationDto } from '../dto/update-negotiation.dto';
import { NegotiationSearchDto } from '../dto/negotiation-search.dto';
import { Negotiation } from '../entities/negotiation.entity';
import { NegotiationStatus } from '../enums/negotiation-status.enum';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('NegotiationsController', () => {
    let controller: NegotiationsController;
    let mockNegotiationsService: any;

    beforeEach(async () => {
        mockNegotiationsService = {
            createNegotiation: jest.fn(),
            searchNegotiations: jest.fn(),
            getNegotiation: jest.fn(),
            updateNegotiation: jest.fn(),
            shareOffer: jest.fn(),
            acceptOffer: jest.fn(),
            rejectOffer: jest.fn(),
            closeNegotiation: jest.fn(),
            getHistory: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [NegotiationsController],
            providers: [
                { provide: NegotiationsService, useValue: mockNegotiationsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<NegotiationsController>(NegotiationsController);
    });

    const mockRequest = {
        user: {
            sub: 'user-uuid',
        },
    } as unknown as Request;

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ create', async () => {
        const dto: CreateNegotiationDto = {
            leadId: 'lead-uuid',
            assignedUserId: 'agent-uuid',
            expectedValue: 50000,
        };
        const mockNeg = { id: 'neg-uuid', ...dto } as unknown as Negotiation;
        mockNegotiationsService.createNegotiation.mockResolvedValue(mockNeg);

        const result = await controller.create(dto, mockRequest);

        expect(mockNegotiationsService.createNegotiation).toHaveBeenCalledWith(dto, 'user-uuid');
        expect(result).toEqual(mockNeg);
    });

    it('✓ search', async () => {
        const filters: NegotiationSearchDto = { leadId: 'lead-uuid', page: 1, limit: 10 };
        mockNegotiationsService.searchNegotiations.mockResolvedValue({ items: [], total: 0 });

        const result = await controller.search(filters);

        expect(mockNegotiationsService.searchNegotiations).toHaveBeenCalledWith(filters);
        expect(result).toEqual({ items: [], total: 0 });
    });

    it('✓ update', async () => {
        const dto: UpdateNegotiationDto = { offeredValue: 48000 };
        const mockNeg = { id: 'neg-uuid', offeredValue: 48000 } as Negotiation;
        mockNegotiationsService.updateNegotiation.mockResolvedValue(mockNeg);

        const result = await controller.update('neg-uuid', dto, mockRequest);

        expect(mockNegotiationsService.updateNegotiation).toHaveBeenCalledWith('neg-uuid', dto, 'user-uuid');
        expect(result).toEqual(mockNeg);
    });

    it('✓ shareOffer', async () => {
        const mockNeg = { id: 'neg-uuid', status: NegotiationStatus.OFFER_SHARED } as Negotiation;
        mockNegotiationsService.shareOffer.mockResolvedValue(mockNeg);

        const result = await controller.shareOffer('neg-uuid', mockRequest);

        expect(mockNegotiationsService.shareOffer).toHaveBeenCalledWith('neg-uuid', 'user-uuid');
        expect(result).toEqual(mockNeg);
    });
});
