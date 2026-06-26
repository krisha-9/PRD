import { Test, TestingModule } from '@nestjs/testing';
import { CustomerLedgersService } from './customer-ledgers.service';
import { CustomerLedgerRepository } from '../repositories/customer-ledger.repository';
import { InstallmentRepository } from '../repositories/installment.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { CreateLedgerDto } from '../dto/create-ledger.dto';
import { CustomerLedger } from '../entities/customer-ledger.entity';
import { Installment } from '../entities/installment.entity';
import { InstallmentStatus } from '../enums/installment-status.enum';
import { BadRequestException } from '@nestjs/common';

describe('CustomerLedgersService', () => {
    let service: CustomerLedgersService;
    let mockLedgerRepo: any;
    let mockInstallmentRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockLedgerRepo = {
            findByCustomer: jest.fn(),
            findByBooking: jest.fn(),
            save: jest.fn(),
            findById: jest.fn(),
        };

        mockInstallmentRepo = {
            findByLedger: jest.fn(),
            save: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                CustomerLedgersService,
                { provide: CustomerLedgerRepository, useValue: mockLedgerRepo },
                { provide: InstallmentRepository, useValue: mockInstallmentRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<CustomerLedgersService>(CustomerLedgersService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createLedger', () => {
        it('✓ should create ledger and calculate pendingAmount', async () => {
            mockLedgerRepo.findByCustomer.mockResolvedValue(null);
            mockLedgerRepo.findByBooking.mockResolvedValue(null);
            mockLedgerRepo.save.mockImplementation((l) => Promise.resolve({ id: 'ledger-1', ...l }));

            const dto: CreateLedgerDto = {
                customerId: 'customer-1',
                bookingId: 'booking-1',
                totalAmount: 5000000,
            };

            const result = await service.createLedger(dto, 'user-1');

            expect(result.id).toBe('ledger-1');
            expect(result.pendingAmount).toBe(5000000);
            expect(result.status).toBe('ACTIVE');
            expect(mockLedgerRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'CUSTOMER_LEDGER_CREATED' })
            );
        });

        it('✓ should throw BadRequestException if customer already has a ledger', async () => {
            mockLedgerRepo.findByCustomer.mockResolvedValue({ id: 'ledger-existing' } as CustomerLedger);

            const dto: CreateLedgerDto = {
                customerId: 'customer-1',
                bookingId: 'booking-1',
                totalAmount: 5000000,
            };

            await expect(service.createLedger(dto, 'user-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('recordPayment', () => {
        it('✓ should record payment and allocate to installments', async () => {
            const ledger = {
                id: 'ledger-1',
                totalAmount: 100000,
                amountReceived: 0,
                pendingAmount: 100000,
                status: 'ACTIVE',
            } as CustomerLedger;
            mockLedgerRepo.findById.mockResolvedValue(ledger);
            mockLedgerRepo.save.mockImplementation((l) => Promise.resolve(l));

            const inst1 = { id: 'inst-1', amount: 40000, paidAmount: 0, status: InstallmentStatus.PENDING } as Installment;
            const inst2 = { id: 'inst-2', amount: 60000, paidAmount: 0, status: InstallmentStatus.PENDING } as Installment;
            mockInstallmentRepo.findByLedger.mockResolvedValue([inst1, inst2]);
            mockInstallmentRepo.save.mockImplementation((i) => Promise.resolve(i));

            const result = await service.recordPayment('ledger-1', 50000, 'user-1');

            expect(result.amountReceived).toBe(50000);
            expect(result.pendingAmount).toBe(50000);
            expect(inst1.status).toBe(InstallmentStatus.PAID);
            expect(inst1.paidAmount).toBe(40000);
            expect(inst2.status).toBe(InstallmentStatus.PARTIALLY_PAID);
            expect(inst2.paidAmount).toBe(10000);
            expect(mockLedgerRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'LEDGER_PAYMENT_RECORDED' })
            );
        });
    });
});
