import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../../core/auth/auth.module';

// Entities
import { FinancialTransaction } from './entities/financial-transaction.entity';
import { CustomerLedger } from './entities/customer-ledger.entity';
import { Installment } from './entities/installment.entity';
import { FinancialSecurityLog } from './entities/financial-security-log.entity';

// Repositories
import { FinancialTransactionRepository } from './repositories/financial-transaction.repository';
import { CustomerLedgerRepository } from './repositories/customer-ledger.repository';
import { InstallmentRepository } from './repositories/installment.repository';
import { FinancialSecurityLogRepository } from './repositories/financial-security-log.repository';

// Services
import { FinanceKeyProvider } from './services/finance-key.provider';
import { FinancialTransactionsService } from './services/financial-transactions.service';
import { CustomerLedgersService } from './services/customer-ledgers.service';
import { InstallmentsService } from './services/installments.service';
import { FinancialSecurityService } from './services/financial-security.service';
import { FinanceAnalyticsService } from './services/finance-analytics.service';

// Controllers
import { FinancialTransactionsController } from './controllers/financial-transactions.controller';
import { CustomerLedgersController } from './controllers/customer-ledgers.controller';
import { InstallmentsController } from './controllers/installments.controller';
import { FinanceAnalyticsController } from './controllers/finance-analytics.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            FinancialTransaction,
            CustomerLedger,
            Installment,
            FinancialSecurityLog,
        ]),
        AuthModule,
    ],
    controllers: [
        FinancialTransactionsController,
        CustomerLedgersController,
        InstallmentsController,
        FinanceAnalyticsController,
    ],
    providers: [
        // Repositories
        FinancialTransactionRepository,
        CustomerLedgerRepository,
        InstallmentRepository,
        FinancialSecurityLogRepository,
        // Services
        FinanceKeyProvider,
        FinancialTransactionsService,
        CustomerLedgersService,
        InstallmentsService,
        FinancialSecurityService,
        FinanceAnalyticsService,
    ],
    exports: [
        FinancialTransactionsService,
        CustomerLedgersService,
        InstallmentsService,
        FinanceAnalyticsService,
    ],
})
export class FinanceModule {}
