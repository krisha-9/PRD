import { Test, TestingModule } from '@nestjs/testing';
import { InstallmentsService } from './installments.service';
import { InstallmentRepository } from '../repositories/installment.repository';
import { CustomerLedgerRepository } from '../repositories/customer-ledger.repository';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { CreateInstallmentDto } from '../dto/create-installment.dto';
import { Installment } from '../entities/installment.entity';
import { InstallmentStatus } from '../enums/installment-status.enum';
import { CustomerLedger } from '../entities/customer-ledger.entity';

describe('InstallmentsService', () => {
    let service: InstallmentsService;
    let mockInstallmentRepo: any;
    let mockLedgerRepo: any;
    let mockAuditEventRepo: any;

    beforeEach(async () => {
        mockInstallmentRepo = {
            findByLedger: jest.fn(),
            save: jest.fn(),
            findById: jest.fn(),
            findOverdueInstallments: jest.fn(),
            markPaid: jest.fn(),
        };

        mockLedgerRepo = {
            findById: jest.fn(),
            save: jest.fn(),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                InstallmentsService,
                { provide: InstallmentRepository, useValue: mockInstallmentRepo },
                { provide: CustomerLedgerRepository, useValue: mockLedgerRepo },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
            ],
        }).compile();

        service = module.get<InstallmentsService>(InstallmentsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createInstallment', () => {
        it('✓ should create installment linked to ledger', async () => {
            mockLedgerRepo.findById.mockResolvedValue({ id: 'ledger-1' } as CustomerLedger);
            mockInstallmentRepo.findByLedger.mockResolvedValue([]);
            mockInstallmentRepo.save.mockImplementation((i) => Promise.resolve({ id: 'inst-1', ...i }));

            const dto: CreateInstallmentDto = {
                ledgerId: 'ledger-1',
                dueDate: new Date().toISOString(),
                amount: 20000,
                remarks: 'Installment 1',
            };

            const result = await service.createInstallment(dto, 'user-1');

            expect(result.id).toBe('inst-1');
            expect(result.installmentNumber).toBe('INST-1');
            expect(result.status).toBe(InstallmentStatus.PENDING);
            expect(mockInstallmentRepo.save).toHaveBeenCalled();
        });
    });

    describe('markOverdueInstallments', () => {
        it('✓ should scan and flag overdue installments, updating ledger status', async () => {
            const inst = {
                id: 'inst-1',
                ledgerId: 'ledger-1',
                status: InstallmentStatus.PENDING,
            } as Installment;
            mockInstallmentRepo.findOverdueInstallments.mockResolvedValue([inst]);
            mockInstallmentRepo.save.mockImplementation((i) => Promise.resolve(i));

            const ledger = {
                id: 'ledger-1',
                status: 'ACTIVE',
            } as CustomerLedger;
            mockLedgerRepo.findById.mockResolvedValue(ledger);
            mockLedgerRepo.save.mockImplementation((l) => Promise.resolve(l));

            await service.markOverdueInstallments('127.0.0.1', 'unknown');

            expect(inst.status).toBe(InstallmentStatus.OVERDUE);
            expect(ledger.status).toBe('OVERDUE');
            expect(mockInstallmentRepo.save).toHaveBeenCalledWith(inst);
            expect(mockLedgerRepo.save).toHaveBeenCalledWith(ledger);
        });
    });
});
