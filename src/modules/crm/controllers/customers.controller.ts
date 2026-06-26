import { Controller, Get, Param, Query, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { CustomersService } from '../services/customers.service';
import { CustomerSearchDto } from '../dto/customer-search.dto';
import { Customer } from '../entities/customer.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Customers')
@Controller({ path: 'customers', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class CustomersController {
    constructor(private readonly customersService: CustomersService) {}

    @Get()
    @Permissions('customers:read')
    @ApiOperation({
        summary: 'Search Customers',
        description: 'Requires customers:read permission'
    })
    @ApiQuery({ name: 'leadId', required: false })
    @ApiQuery({ name: 'bookingId', required: false })
    @ApiQuery({ name: 'email', required: false })
    @ApiQuery({ name: 'phone', required: false })
    @ApiQuery({ name: 'page', required: false })
    @ApiQuery({ name: 'limit', required: false })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: CustomerSearchDto): Promise<{ items: Customer[]; total: number }> {
        return this.customersService.searchCustomers(filters);
    }

    @Get(':id')
    @Permissions('customers:read')
    @ApiOperation({
        summary: 'Get Customer Details',
        description: 'Requires customers:read permission'
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Customer retrieved.' })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Customer not found.' })
    async getOne(@Param('id') id: string): Promise<Customer> {
        return this.customersService.findCustomer(id);
    }
}
