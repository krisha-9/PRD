import { Controller, Post, Get, Body, Query, Param, UseGuards, Req, NotFoundException, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';
import { CurrentUser } from '../../../core/auth/decorators/current-user.decorator';
import { CreateFinancialTransactionDto } from '../dto/create-financial-transaction.dto';
import { FinancialSearchDto } from '../dto/financial-search.dto';
import { FinancialTransactionsService } from '../services/financial-transactions.service';
import { FinancialSecurityService } from '../services/financial-security.service';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('finance')
export class FinancialTransactionsController {
    constructor(
        private readonly transactionsService: FinancialTransactionsService,
        private readonly securityService: FinancialSecurityService,
    ) {}

    @Post('transactions')
    @Permissions('finance:create')
    @ApiOperation({ summary: 'Create new financial transaction' })
    async createTransaction(
        @Body() dto: CreateFinancialTransactionDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        const tx = await this.transactionsService.createTransaction(
            dto,
            user.sub,
            req.ip,
            req.headers['user-agent']
        );
        await this.transactionsService.decryptCashAmount(tx, user.roles, user.userType, user.sub, req.ip, req.headers['user-agent']);
        return tx;
    }

    @Get('transactions')
    @Permissions('finance:read')
    @ApiOperation({ summary: 'Search and paginate financial transactions' })
    async searchTransactions(
        @Query() filters: FinancialSearchDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        const result = await this.transactionsService.paginate(filters);
        for (const tx of result.items) {
            await this.transactionsService.decryptCashAmount(tx, user.roles, user.userType, user.sub, req.ip, req.headers['user-agent']);
        }
        return result;
    }

    @Get('transactions/:id')
    @Permissions('finance:read')
    @ApiOperation({ summary: 'Get financial transaction by ID' })
    async getTransaction(
        @Param('id') id: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        const tx = await this.transactionsService.getTransaction(id);
        if (!tx) {
            throw new NotFoundException(`Transaction with ID ${id} not found`);
        }
        await this.transactionsService.decryptCashAmount(tx, user.roles, user.userType, user.sub, req.ip, req.headers['user-agent']);
        return tx;
    }

    @Post('transactions/:id/verify')
    @Permissions('finance:verify')
    @ApiOperation({ summary: 'Verify and approve financial transaction' })
    async verifyTransaction(
        @Param('id') id: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        const tx = await this.transactionsService.verifyTransaction(
            id,
            user.sub,
            user.roles,
            user.userType,
            req.ip,
            req.headers['user-agent']
        );
        await this.transactionsService.decryptCashAmount(tx, user.roles, user.userType, user.sub, req.ip, req.headers['user-agent']);
        return tx;
    }

    @Post('transactions/:id/cancel')
    @Permissions('finance:verify')
    @ApiOperation({ summary: 'Cancel financial transaction' })
    async cancelTransaction(
        @Param('id') id: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        const tx = await this.transactionsService.cancelTransaction(
            id,
            user.sub,
            req.ip,
            req.headers['user-agent']
        );
        await this.transactionsService.decryptCashAmount(tx, user.roles, user.userType, user.sub, req.ip, req.headers['user-agent']);
        return tx;
    }

    @Post('security/password')
    @ApiOperation({ summary: 'Configure or set financial security password' })
    async setFinancialPassword(
        @Body('password') password: string,
        @CurrentUser() user: any
    ) {
        if (!password) {
            throw new BadRequestException('Password is required');
        }
        await this.securityService.setFinancialPassword(user.sub, password);
        return { message: 'Financial security password set successfully' };
    }

    @Post('security/validate')
    @ApiOperation({ summary: 'Validate financial security password' })
    async validateFinancialPassword(
        @Body('password') password: string,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        if (!password) {
            throw new BadRequestException('Password is required');
        }
        const ok = await this.securityService.validateSecurityPassword(
            user.sub,
            password,
            req.ip,
            req.headers['user-agent'] || 'unknown'
        );
        return { success: ok };
    }
}
