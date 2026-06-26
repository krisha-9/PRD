import { Test, TestingModule } from '@nestjs/testing';
import { CrmAnalyticsController } from './crm-analytics.controller';
import { CrmAnalyticsService } from '../services/crm-analytics.service';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('CrmAnalyticsController', () => {
    let controller: CrmAnalyticsController;
    let mockAnalyticsService: any;

    beforeEach(async () => {
        mockAnalyticsService = {
            getConversionFunnel: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [CrmAnalyticsController],
            providers: [
                { provide: CrmAnalyticsService, useValue: mockAnalyticsService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<CrmAnalyticsController>(CrmAnalyticsController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ getConversionFunnel', async () => {
        const mockFunnel = {
            qualifiedLeads: 10,
            openNegotiations: 5,
            offersShared: 3,
            offersAccepted: 2,
            bookingsCreated: 2,
            bookingsConfirmed: 2,
            customersConverted: 2,
            conversionRate: 20,
        };
        mockAnalyticsService.getConversionFunnel.mockResolvedValue(mockFunnel);

        const result = await controller.getConversionFunnel();

        expect(mockAnalyticsService.getConversionFunnel).toHaveBeenCalled();
        expect(result).toEqual(mockFunnel);
    });
});
