import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Customer } from '../entities/customer.entity';
import { CustomerRepository } from './customer.repository';

describe('CustomerRepository', () => {
    let repository: CustomerRepository;
    let mockTypeormRepository: jest.Mocked<Repository<Customer>>;

    beforeEach(async () => {
        mockTypeormRepository = {
            findOne: jest.fn(),
            find: jest.fn(),
            save: jest.fn(),
        } as any;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                CustomerRepository,
                {
                    provide: getRepositoryToken(Customer),
                    useValue: mockTypeormRepository,
                },
            ],
        }).compile();

        repository = module.get<CustomerRepository>(CustomerRepository);
    });

    it('should be defined', () => {
        expect(repository).toBeDefined();
    });

    it('✓ should find customer by customerCode', async () => {
        const mockCustomer = { id: 'c-1', customerCode: 'CUS-2026-000001' } as Customer;
        mockTypeormRepository.findOne.mockResolvedValue(mockCustomer);

        const result = await repository.findByCustomerCode('CUS-2026-000001');

        expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
            where: { customerCode: 'CUS-2026-000001' },
        });
        expect(result).toEqual(mockCustomer);
    });

    it('✓ should find customer by leadId', async () => {
        const mockCustomer = { id: 'c-1', leadId: 'lead-1' } as Customer;
        mockTypeormRepository.findOne.mockResolvedValue(mockCustomer);

        const result = await repository.findByLead('lead-1');

        expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
            where: { leadId: 'lead-1' },
        });
        expect(result).toEqual(mockCustomer);
    });

    it('✓ should find customer by bookingId', async () => {
        const mockCustomer = { id: 'c-1', bookingId: 'booking-1' } as Customer;
        mockTypeormRepository.findOne.mockResolvedValue(mockCustomer);

        const result = await repository.findByBooking('booking-1');

        expect(mockTypeormRepository.findOne).toHaveBeenCalledWith({
            where: { bookingId: 'booking-1' },
        });
        expect(result).toEqual(mockCustomer);
    });
});
