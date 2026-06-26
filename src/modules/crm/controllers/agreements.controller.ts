import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { AgreementsService } from '../services/agreements.service';
import { CreateAgreementDto } from '../dto/create-agreement.dto';
import { UpdateAgreementDto } from '../dto/update-agreement.dto';
import { AgreementSearchDto } from '../dto/agreement-search.dto';
import { Agreement } from '../entities/agreement.entity';
import { AgreementStatus } from '../enums/agreement-status.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Agreements')
@Controller({ path: 'agreements', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class AgreementsController {
    constructor(private readonly agreementsService: AgreementsService) {}

    @Post()
    @Permissions('agreements:create')
    @ApiOperation({ summary: 'Create Agreement', description: 'Requires agreements:create permission' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Agreement created.' })
    async create(@Body() dto: CreateAgreementDto, @Req() req: Request): Promise<Agreement> {
        const userId = (req.user as any)?.sub;
        return this.agreementsService.createAgreement(dto, userId);
    }

    @Get()
    @Permissions('agreements:read')
    @ApiOperation({ summary: 'Search Agreements', description: 'Requires agreements:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: AgreementSearchDto): Promise<{ items: Agreement[]; total: number }> {
        return this.agreementsService.searchAgreements(filters);
    }

    @Get(':id')
    @Permissions('agreements:read')
    @ApiOperation({ summary: 'Get Agreement Details', description: 'Requires agreements:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Agreement retrieved.' })
    async getOne(@Param('id') id: string): Promise<Agreement> {
        return this.agreementsService.getAgreement(id);
    }

    @Get(':id/history')
    @Permissions('agreements:read')
    @ApiOperation({ summary: 'Get Agreement Version Lineage', description: 'Requires agreements:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Agreement version lineage history retrieved.' })
    async getHistory(@Param('id') id: string): Promise<Agreement[]> {
        return this.agreementsService.getAgreementHistory(id);
    }

    @Patch(':id')
    @Permissions('agreements:update')
    @ApiOperation({ summary: 'Update Agreement / Create New Version', description: 'Requires agreements:update permission. Duplicates agreement to new version if APPROVED/EXECUTED.' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Agreement updated.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateAgreementDto,
        @Req() req: Request
    ): Promise<Agreement> {
        const userId = (req.user as any)?.sub;
        return this.agreementsService.updateAgreement(id, dto, userId);
    }

    @Patch(':id/status')
    @Permissions('agreements:transition')
    @ApiOperation({ summary: 'Transition Agreement Status', description: 'Requires agreements:transition permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Agreement status transitioned.' })
    async transitionStatus(
        @Param('id') id: string,
        @Body('status') status: AgreementStatus,
        @Req() req: Request
    ): Promise<Agreement> {
        const userId = (req.user as any)?.sub;
        return this.agreementsService.transitionStatus(id, status, userId);
    }

    @Delete(':id')
    @Permissions('agreements:delete')
    @ApiOperation({ summary: 'Delete Agreement', description: 'Requires agreements:delete permission. Blocks if registration exists.' })
    @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Agreement deleted.' })
    async delete(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        await this.agreementsService.deleteAgreement(id, userId);
    }
}
