import { Controller, Post, Get, Body, Param, UseGuards, Req, NotFoundException, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';
import { CurrentUser } from '../../../core/auth/decorators/current-user.decorator';
import { CreateInstallmentDto } from '../dto/create-installment.dto';
import { InstallmentsService } from '../services/installments.service';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('finance')
export class InstallmentsController {
    constructor(private readonly installmentsService: InstallmentsService) {}

    @Post('installments')
    @Permissions('finance:installments:create')
    @ApiOperation({ summary: 'Create installment record' })
    async createInstallment(
        @Body() dto: CreateInstallmentDto,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        return this.installmentsService.createInstallment(dto, user.sub, req.ip, req.headers['user-agent']);
    }

    @Get('installments')
    @Permissions('finance:installments:read')
    @ApiOperation({ summary: 'List all installments' })
    async listInstallments() {
        return this.installmentsService['installmentRepo'].findAll();
    }

    @Post('installments/:id/pay')
    @Permissions('finance:installments:update')
    @ApiOperation({ summary: 'Record payment directly on installment' })
    async payInstallment(
        @Param('id') id: string,
        @Body('amount') amount: number,
        @CurrentUser() user: any,
        @Req() req: any
    ) {
        if (!amount || amount <= 0) {
            throw new BadRequestException('Valid payment amount is required');
        }
        return this.installmentsService.markInstallmentPaid(id, amount, user.sub, req.ip, req.headers['user-agent']);
    }
}
