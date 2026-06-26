import { Test, TestingModule } from '@nestjs/testing';
import { CustomersController } from './customers.controller';
import { CustomersService } from '../services/customers.service';
import { Customer } from '../entities/customer.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';

describe('CustomersController', () => {
    let controller: CustomersController;
    let mockCustomersService: any;

    beforeEach(async () => {
        mockCustomersService = {
            findCustomer: jest.fn(),
            searchCustomers: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            controllers: [CustomersController],
            providers: [
                { provide: CustomersService, useValue: mockCustomersService },
            ],
        })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PermissionsGuard)
        .useValue({ canActivate: () => true })
        .compile();

        controller = module.get<CustomersController>(CustomersController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('✓ search', async () => {
        mockCustomersService.searchCustomers.mockResolvedValue({ items: [], total: 0 });

        const result = await controller.search({ page: 1, limit: 10 });

        expect(mockCustomersService.searchCustomers).toHaveBeenCalledWith({ page: 1, limit: 10 });
        expect(result).toEqual({ items: [], total: 0 });
    });

    it('✓ getOne', async () => {
        const mockCustomer = { id: 'cust-uuid' } as Customer;
        mockCustomersService.findCustomer.mockResolvedValue(mockCustomer);

        const result = await controller.getOne('cust-uuid');

        expect(mockCustomersService.findCustomer).toHaveBeenCalledWith('cust-uuid');
        expect(result).toEqual(mockCustomer);
    });
});
