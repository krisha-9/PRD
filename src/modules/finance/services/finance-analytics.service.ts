import { Injectable } from '@nestjs/common';
import { FinancialTransactionRepository } from '../repositories/financial-transaction.repository';
import { CustomerLedgerRepository } from '../repositories/customer-ledger.repository';
import { InstallmentRepository } from '../repositories/installment.repository';
import { TransactionType } from '../enums/transaction-type.enum';

@Injectable()
export class FinanceAnalyticsService {
    constructor(
        private readonly transactionRepo: FinancialTransactionRepository,
        private readonly ledgerRepo: CustomerLedgerRepository,
        private readonly installmentRepo: InstallmentRepository,
    ) {}

    async getDashboardMetrics(): Promise<{
        revenue: number;
        collectionRate: number;
        outstandingAmount: number;
        overdueAmount: number;
        recoveryRate: number;
        monthlyRevenue: Record<string, number>;
        cashConversionSummary: {
            totalWhiteAmount: number;
            totalConvertedCashAmount: number;
        };
    }> {
        // 1. Revenue
        const verifiedTx = await this.transactionRepo.findVerifiedTransactions();
        let revenue = 0;
        for (const tx of verifiedTx) {
            const amt = Number(tx.whiteAmount) + Number(tx.convertedCashAmount);
            if (tx.transactionType === TransactionType.REFUND) {
                revenue -= amt;
            } else {
                revenue += amt;
            }
        }

        // 2. Collection Rate & Outstanding Amount
        const ledgers = await this.ledgerRepo.findAll();
        let totalAmount = 0;
        let amountReceived = 0;
        let outstandingAmount = 0;
        for (const l of ledgers) {
            totalAmount += Number(l.totalAmount);
            amountReceived += Number(l.amountReceived);
            outstandingAmount += Number(l.pendingAmount);
        }
        const collectionRate = totalAmount > 0 ? (amountReceived / totalAmount) * 100 : 0;

        // 3. Overdue Amount
        const overdueInsts = await this.installmentRepo.findOverdueInstallments();
        let overdueAmount = 0;
        for (const inst of overdueInsts) {
            overdueAmount += (Number(inst.amount) - Number(inst.paidAmount));
        }

        // 4. Recovery Rate
        const allInsts = await this.installmentRepo.findAll();
        let totalInstAmount = 0;
        let paidInstAmount = 0;
        for (const inst of allInsts) {
            totalInstAmount += Number(inst.amount);
            paidInstAmount += Number(inst.paidAmount);
        }
        const recoveryRate = totalInstAmount > 0 ? (paidInstAmount / totalInstAmount) * 100 : 0;

        // 5. Monthly Revenue
        const currentYear = new Date().getFullYear();
        const monthlyRevenue: Record<string, number> = {};
        for (let i = 1; i <= 12; i++) {
            monthlyRevenue[`${currentYear}-${i.toString().padStart(2, '0')}`] = 0;
        }
        for (const tx of verifiedTx) {
            const txYear = tx.createdAt.getFullYear();
            if (txYear !== currentYear) continue;
            const txMonth = tx.createdAt.getMonth() + 1;
            const key = `${txYear}-${txMonth.toString().padStart(2, '0')}`;
            const amt = Number(tx.whiteAmount) + Number(tx.convertedCashAmount);
            if (tx.transactionType === TransactionType.REFUND) {
                monthlyRevenue[key] -= amt;
            } else {
                monthlyRevenue[key] += amt;
            }
        }

        // 6. Cash Conversion Summary
        let totalWhiteAmount = 0;
        let totalConvertedCashAmount = 0;
        for (const tx of verifiedTx) {
            if (tx.transactionType !== TransactionType.REFUND) {
                totalWhiteAmount += Number(tx.whiteAmount);
                totalConvertedCashAmount += Number(tx.convertedCashAmount);
            } else {
                totalWhiteAmount -= Number(tx.whiteAmount);
                totalConvertedCashAmount -= Number(tx.convertedCashAmount);
            }
        }

        return {
            revenue: parseFloat(revenue.toFixed(2)),
            collectionRate: parseFloat(collectionRate.toFixed(2)),
            outstandingAmount: parseFloat(outstandingAmount.toFixed(2)),
            overdueAmount: parseFloat(overdueAmount.toFixed(2)),
            recoveryRate: parseFloat(recoveryRate.toFixed(2)),
            monthlyRevenue,
            cashConversionSummary: {
                totalWhiteAmount: parseFloat(totalWhiteAmount.toFixed(2)),
                totalConvertedCashAmount: parseFloat(totalConvertedCashAmount.toFixed(2)),
            },
        };
    }
}
