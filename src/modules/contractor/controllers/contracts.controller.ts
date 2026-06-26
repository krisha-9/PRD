import {
    Controller,
    Post,
    Get,
    Patch,
    Delete,
    Body,
    Param,
    Query,
    Req,
    UseGuards,
    HttpStatus,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiBearerAuth,
    ApiParam,
    ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ContractsService } from '../services/contracts.service';
import { CreateContractDto } from '../dto/create-contract.dto';
import { UpdateContractDto } from '../dto/update-contract.dto';
import { ContractSearchDto } from '../dto/contract-search.dto';
import { ContractorContract } from '../entities/contractor-contract.entity';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

/**
 * REST API Controller governing Contractor Contract lifecycle operations.
 * 
 * ## Contract Lifecycle
 * Supports onboarding, reviews, signature bindings, status transitions, activation,
 * termination, renewals, and expiration schedules.
 *
 * ## Version Lineage & Immutable History
 * Contracts are revision-versioned (N+1). Mutating an active contract creates a version tree branch
 * leaving historical contract snapshots intact.
 *
 * ## Approval Workflow
 * Employs approval rule matrix evaluation based on contract values and actor permissions.
 *
 * ## Enterprise RBAC
 * Enforces role-based permissions gates on all controller endpoints.
 */
@ApiTags('Contractor - Contracts')
@Controller('contractor/contracts')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class ContractsController {
    constructor(private readonly contractsService: ContractsService) {}

    @Post()
    @Permissions('contracts:create')
    @ApiOperation({
        summary: 'Create Contractor Contract',
        description: 'Creates a draft contractor contract. Requires contracts:create permission.',
    })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Contract successfully created.', type: ContractorContract })
    async createContract(
        @Body() dto: CreateContractDto,
        @Req() req: Request,
    ): Promise<ContractorContract> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.contractsService.createContract(dto, userId, ipAddress, userAgent);
    }

    @Patch(':id')
    @Permissions('contracts:update')
    @ApiOperation({
        summary: 'Update Contract Profile Details',
        description: 'Updates details of a draft contract. Requires contracts:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract successfully updated.', type: ContractorContract })
    async updateContract(
        @Param('id') id: string,
        @Body() dto: UpdateContractDto,
        @Req() req: Request,
    ): Promise<ContractorContract> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.contractsService.updateContract(id, dto, userId, ipAddress, userAgent);
    }

    @Get()
    @Permissions('contracts:read')
    @ApiOperation({
        summary: 'Query and Search Contractor Contracts',
        description: 'Paginated contract lists with filters. Requires contracts:read permission.',
    })
    @ApiResponse({ status: HttpStatus.OK, description: 'Paginated contracts list retrieved successfully.' })
    async getContracts(@Query() filters: ContractSearchDto) {
        return this.contractsService.paginate(filters);
    }

    @Get(':id')
    @Permissions('contracts:read')
    @ApiOperation({
        summary: 'Get Contract by ID',
        description: 'Retrieves contract metadata. Requires contracts:read permission.',
    })
    @ApiParam({ name: 'id', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract details retrieved successfully.', type: ContractorContract })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Contract not found.' })
    async getContractById(@Param('id') id: string): Promise<ContractorContract> {
        return this.contractsService.findContract(id);
    }

    @Get('number/:contractNumber')
    @Permissions('contracts:read')
    @ApiOperation({
        summary: 'Get Contract by Number',
        description: 'Looks up active contract detail by its alphanumeric code. Requires contracts:read permission.',
    })
    @ApiParam({ name: 'contractNumber', description: 'Contract Unique Reference Number (e.g. CON-2026-000001)' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract details retrieved successfully.', type: ContractorContract })
    @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Contract not found.' })
    async getContractByNumber(@Param('contractNumber') contractNumber: string): Promise<ContractorContract> {
        return this.contractsService.findByContractNumber(contractNumber);
    }

    @Get('vendor/:vendorId')
    @Permissions('contracts:read')
    @ApiOperation({
        summary: 'Get Contracts by Vendor ID',
        description: 'Returns all contracts linked to a vendor. Requires contracts:read permission.',
    })
    @ApiParam({ name: 'vendorId', description: 'Vendor UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contracts list retrieved.', type: [ContractorContract] })
    async getContractsByVendor(@Param('vendorId') vendorId: string): Promise<ContractorContract[]> {
        return this.contractsService.findByVendor(vendorId);
    }

    @Get('project/:projectId')
    @Permissions('contracts:read')
    @ApiOperation({
        summary: 'Get Contracts by Project ID',
        description: 'Returns all contracts assigned under a Project. Requires contracts:read permission.',
    })
    @ApiParam({ name: 'projectId', description: 'Project UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contracts list retrieved.', type: [ContractorContract] })
    async getContractsByProject(@Param('projectId') projectId: string): Promise<ContractorContract[]> {
        return this.contractsService.findByProject(projectId);
    }

    @Patch(':id/approve')
    @Permissions('contracts:approve')
    @ApiOperation({
        summary: 'Approve Contract',
        description: 'Locks contract drafts to APPROVED state. Requires contracts:approve permission.',
    })
    @ApiParam({ name: 'id', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract successfully approved.', type: ContractorContract })
    async approveContract(
        @Param('id') id: string,
        @Body() body: { remarks: string },
        @Req() req: Request,
    ): Promise<ContractorContract> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.contractsService.approveContract(id, userId, ipAddress, userAgent);
    }

    @Patch(':id/terminate')
    @Permissions('contracts:update')
    @ApiOperation({
        summary: 'Terminate Contract',
        description: 'Sets contract state to TERMINATED. Requires contracts:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract terminated.', type: ContractorContract })
    async terminateContract(
        @Param('id') id: string,
        @Body() body: { reason: string },
        @Req() req: Request,
    ): Promise<ContractorContract> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.contractsService.terminateContract(id, userId, ipAddress, userAgent);
    }

    @Patch(':id/activate')
    @Permissions('contracts:update')
    @ApiOperation({
        summary: 'Activate Contract',
        description: 'Transitions contract state to ACTIVE. Requires contracts:update permission.',
    })
    @ApiParam({ name: 'id', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract activated.', type: ContractorContract })
    async activateContract(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<ContractorContract> {
        const userId = (req.user as any)?.sub;
        const ipAddress = req.ip;
        const userAgent = req.headers['user-agent'];
        return this.contractsService.activateContract(id, userId, ipAddress, userAgent);
    }

    @Delete(':id')
    @Permissions('contracts:delete')
    @ApiOperation({
        summary: 'Soft Delete Contract draft',
        description: 'Deletes draft contracts. Requires contracts:delete permission.',
    })
    @ApiParam({ name: 'id', description: 'Contract UUID' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Contract draft successfully soft-deleted.' })
    async deleteContract(
        @Param('id') id: string,
        @Req() req: Request,
    ): Promise<void> {
        const userId = (req.user as any)?.sub;
        return this.contractsService.deleteContract(id, userId);
    }
}
