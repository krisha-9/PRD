import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from './customers.service';
import { CustomerRepository } from '../repositories/customer.repository';
import { LeadRepository } from '../repositories/lead.repository';
import { BookingRepository } from '../repositories/booking.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { Customer } from '../entities/customer.entity';
import { Lead } from '../entities/lead.entity';
import { Booking } from '../entities/booking.entity';
import { CustomerStatus } from '../enums/customer-status.enum';

describe('CustomersService', () => {
    let service: CustomersService;
    let mockCustomerRepo: any;
    let mockLeadRepo: any;
    let mockBookingRepo: any;
    let mockAuditEventRepo: any;
    let mockConnectionQuery: jest.Mock;

    beforeEach(async () => {
        mockConnectionQuery = jest.fn();
        mockCustomerRepo = {
            findById: jest.fn(),
            findByLead: jest.fn(),
            findByBooking: jest.fn(),
            save: jest.fn(),
            paginate: jest.fn(),
            getQueryBuilder: jest.fn().mockReturnValue({
                connection: {
                    query: mockConnectionQuery,
                },
            }),
        };
        mockLeadRepo = {
            findById: jest.fn(),
        };
        mockBookingRepo = {
            findById: jest.fn(),
        };
        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                CustomersService,
                { provide: CustomerRepository, useValue: mockCustomerRepo },
                { provide: LeadRepository, useValue: mockLeadRepo },
                { provide: BookingRepository, useValue: mockBookingRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<CustomersService>(CustomersService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createCustomer', () => {
        it('✓ should create customer and generate unique customerCode using sequence', async () => {
            mockCustomerRepo.findByLead.mockResolvedValue(null);
            mockCustomerRepo.findByBooking.mockResolvedValue(null);
            mockLeadRepo.findById.mockResolvedValue({
                id: 'lead-1',
                firstName: 'Alice',
                lastName: 'Smith',
                email: 'alice@example.com',
                phone: '111-222',
            } as Lead);
            mockBookingRepo.findById.mockResolvedValue({ id: 'booking-1' } as Booking);
            mockConnectionQuery.mockResolvedValue([{ val: '5' }]);
            mockCustomerRepo.save.mockImplementation((c) => Promise.resolve({ id: 'cust-1', ...c }));

            const result = await service.createCustomer('lead-1', 'booking-1', 'user-1');

            expect(result.id).toBe('cust-1');
            expect(result.customerCode).toContain('CUS-');
            expect(result.firstName).toBe('Alice');
            expect(result.email).toBe('alice@example.com');
            expect(result.status).toBe(CustomerStatus.ACTIVE);
            expect(mockCustomerRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'CUSTOMER_CREATED' })
            );
        });

        it('✓ should return existing customer if already converted by leadId', async () => {
            const existing = { id: 'cust-1', leadId: 'lead-1' } as Customer;
            mockCustomerRepo.findByLead.mockResolvedValue(existing);

            const result = await service.createCustomer('lead-1', 'booking-1', 'user-1');

            expect(result).toEqual(existing);
            expect(mockCustomerRepo.save).not.toHaveBeenCalled();
        });

        it('✓ should return existing customer if already converted by bookingId', async () => {
            const existing = { id: 'cust-2', bookingId: 'booking-1' } as Customer;
            mockCustomerRepo.findByLead.mockResolvedValue(null);
            mockCustomerRepo.findByBooking.mockResolvedValue(existing);

            const result = await service.createCustomer('lead-1', 'booking-1', 'user-1');

            expect(result).toEqual(existing);
            expect(mockCustomerRepo.save).not.toHaveBeenCalled();
        });
    });
});
