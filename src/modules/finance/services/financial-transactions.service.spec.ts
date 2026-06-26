import { Test, TestingModule } from '@nestjs/testing';
import { FinancialTransactionsService } from './financial-transactions.service';
import { FinancialTransactionRepository } from '../repositories/financial-transaction.repository';
import { FinanceKeyProvider } from './finance-key.provider';
import { AuditEventRepository } from '../../../core/auth/repositories/audit-event.repository';
import { ConfigService } from '@nestjs/config';
import { CreateFinancialTransactionDto } from '../dto/create-financial-transaction.dto';
import { TransactionType } from '../enums/transaction-type.enum';
import { TransactionStatus } from '../enums/transaction-status.enum';
import { FinancialTransaction } from '../entities/financial-transaction.entity';
import { ForbiddenException, BadRequestException } from '@nestjs/common';

describe('FinancialTransactionsService', () => {
    let service: FinancialTransactionsService;
    let mockTxRepo: any;
    let mockKeyProvider: any;
    let mockAuditEventRepo: any;
    let mockConfigService: any;
    let mockConnectionQuery: jest.Mock;

    beforeEach(async () => {
        mockConnectionQuery = jest.fn();
        mockTxRepo = {
            save: jest.fn(),
            findById: jest.fn(),
            search: jest.fn(),
            getQueryBuilder: jest.fn().mockReturnValue({
                connection: {
                    query: mockConnectionQuery,
                },
                where: jest.fn().mockReturnThis(),
                getOne: jest.fn(),
            }),
        };

        mockKeyProvider = {
            getKey: jest.fn().mockReturnValue(Buffer.from('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f', 'hex')),
        };

        mockAuditEventRepo = {
            save: jest.fn(),
        };

        mockConfigService = {
            get: jest.fn().mockImplementation((key, defVal) => {
                if (key === 'FINANCE_APPROVAL_THRESHOLD') return 5000000;
                return defVal;
            }),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                FinancialTransactionsService,
                { provide: FinancialTransactionRepository, useValue: mockTxRepo },
                { provide: FinanceKeyProvider, useValue: mockKeyProvider },
                { provide: AuditEventRepository, useValue: mockAuditEventRepo },
                { provide: ConfigService, useValue: mockConfigService },
            ],
        }).compile();

        service = module.get<FinancialTransactionsService>(FinancialTransactionsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createTransaction', () => {
        it('✓ should create transaction and encrypt cash amount', async () => {
            mockConnectionQuery.mockResolvedValue([{ val: '10' }]);
            mockTxRepo.search.mockResolvedValue([]);
            mockTxRepo.save.mockImplementation((t) => Promise.resolve({ id: 'tx-1', ...t }));

            const dto: CreateFinancialTransactionDto = {
                bookingId: 'booking-1',
                customerId: 'customer-1',
                propertyValue: 4000000,
                whiteAmount: 3000000,
                cashAmount: 1000000,
                cashConversionPercentage: 1.5,
                remarks: 'Initial deposit',
            };

            const result = await service.createTransaction(dto, 'user-1');

            expect(result.id).toBe('tx-1');
            expect(result.transactionNumber).toContain('FT-');
            expect(result.convertedCashAmount).toBe(15000); // 1000000 * 1.5%
            expect(result.encryptedCashAmount).toBeDefined();
            expect(mockTxRepo.save).toHaveBeenCalled();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'FINANCIAL_TRANSACTION_CREATED' })
            );
        });

        it('✓ should support idempotency key', async () => {
            const existing = { id: 'tx-existing', idempotencyKey: 'idem-key-1' } as FinancialTransaction;
            const qb = mockTxRepo.getQueryBuilder();
            qb.getOne.mockResolvedValue(existing);

            const dto: CreateFinancialTransactionDto = {
                bookingId: 'booking-1',
                customerId: 'customer-1',
                propertyValue: 4000000,
                whiteAmount: 3000000,
                cashAmount: 1000000,
                cashConversionPercentage: 1.5,
                idempotencyKey: 'idem-key-1',
            };

            const result = await service.createTransaction(dto, 'user-1');

            expect(result).toEqual(existing);
            expect(mockTxRepo.save).not.toHaveBeenCalled();
        });
    });

    describe('verifyTransaction', () => {
        it('✓ should verify pending transaction', async () => {
            const tx = {
                id: 'tx-1',
                transactionType: TransactionType.BOOKING_PAYMENT,
                transactionStatus: TransactionStatus.PENDING,
                propertyValue: 100000,
            } as FinancialTransaction;
            mockTxRepo.findById.mockResolvedValue(tx);
            mockTxRepo.save.mockImplementation((t) => Promise.resolve(t));

            const result = await service.verifyTransaction('tx-1', 'admin-1', ['FINANCE_ADMIN'], 'INTERNAL');

            expect(result.transactionStatus).toBe(TransactionStatus.VERIFIED);
            expect(result.approvedBy).toBe('admin-1');
            expect(result.approvedAt).toBeDefined();
            expect(mockAuditEventRepo.save).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'FINANCIAL_TRANSACTION_APPROVED' })
            );
        });

        it('✓ should throw ForbiddenException if requires approval but user lacks roles', async () => {
            const tx = {
                id: 'tx-1',
                transactionType: TransactionType.REFUND,
                transactionStatus: TransactionStatus.PENDING,
                propertyValue: 100000,
            } as FinancialTransaction;
            mockTxRepo.findById.mockResolvedValue(tx);

            await expect(
                service.verifyTransaction('tx-1', 'user-1', ['SALES_EXECUTIVE'], 'INTERNAL')
            ).rejects.toThrow(ForbiddenException);
        });
    });
});
