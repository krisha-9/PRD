import { Test, TestingModule } from '@nestjs/testing';
import { CrmAnalyticsService } from './crm-analytics.service';
import { LeadRepository } from '../repositories/lead.repository';
import { NegotiationRepository } from '../repositories/negotiation.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { CustomerRepository } from '../repositories/customer.repository';

describe('CrmAnalyticsService', () => {
    let service: CrmAnalyticsService;
    let mockLeadRepo: any;
    let mockNegotiationRepo: any;
    let mockBookingRepo: any;
    let mockCustomerRepo: any;

    beforeEach(async () => {
        const createMockRepo = () => ({
            getQueryBuilder: jest.fn().mockReturnValue({
                getCount: jest.fn().mockResolvedValue(0),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
            }),
        });

        mockLeadRepo = createMockRepo();
        mockNegotiationRepo = createMockRepo();
        mockBookingRepo = createMockRepo();
        mockCustomerRepo = createMockRepo();

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                CrmAnalyticsService,
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: NegotiationRepository, useValue: mockNegotiationRepo },
                { provide: BookingRepository, useValue: mockBookingRepo },
                { provide: CustomerRepository, useValue: mockCustomerRepo },
            ],
        }).compile();

        service = module.get<CrmAnalyticsService>(CrmAnalyticsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    it('✓ should calculate conversion rates and funnel metrics', async () => {
        // Mock Lead count = 10
        mockLeadRepo.getQueryBuilder().getCount.mockResolvedValue(10);
        // Mock Customer count = 2
        mockCustomerRepo.getQueryBuilder().getCount.mockResolvedValue(2);
        // Mock Open Negotiations count = 5
        mockNegotiationRepo.getQueryBuilder().getCount.mockResolvedValue(5);

        const result = await service.getConversionFunnel();

        expect(result.qualifiedLeads).toBe(10);
        expect(result.customersConverted).toBe(2);
        expect(result.conversionRate).toBe(20.0);
    });
});
