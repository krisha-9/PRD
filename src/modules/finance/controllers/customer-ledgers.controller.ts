import { Controller, Post, Get, Body, Param, UseGuards, Req, NotFoundException, BadRequestException, Query } from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';
import { CurrentUser } from '../../../core/auth/decorators/current-user.decorator';
import { CreateLedgerDto } from '../dto/create-ledger.dto';
import { CustomerLedgersService } from '../services/customer-ledgers.service';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('finance')
export class CustomerLedgersController {
    constructor(private readonly ledgersService: CustomerLedgersService) {}

    @Post('ledgers')
    @Permissions('finance:ledger:create')
    @ApiOperation({ summary: 'Create customer ledger' })
    async createLedger(
        @Body() dto: CreateLedgerDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.ledgersService.createLedger(dto, user.sub, req.ip, req.headers['user-agent']);
    }

    @Get('ledgers')
    @Permissions('finance:ledger:read')
    @ApiOperation({ summary: 'List all customer ledgers' })
    async listLedgers() {
        return this.ledgersService['ledgerRepo'].findAll();
    }

    @Get('ledgers/:id')
    @Permissions('finance:ledger:read')
    @ApiOperation({ summary: 'Get customer ledger by ID' })
    async getLedger(@Param('id') id: string) {
        const ledger = await this.ledgersService['ledgerRepo'].findById(id);
        if (!ledger) {
            throw new NotFoundException(`Ledger with ID ${id} not found`);
        }
        return ledger;
    }

    @Post('ledgers/:id/payment')
    @Permissions('finance:ledger:create')
    @ApiOperation({ summary: 'Record payment against ledger' })
    async recordPayment(
        @Param('id') id: string,
        @Body('amount') amount: number,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        if (!amount || amount <= 0) {
            throw new BadRequestException('Valid payment amount is required');
        }
        return this.ledgersService.recordPayment(id, amount, user.sub, req.ip, req.headers['user-agent']);
    }
}
