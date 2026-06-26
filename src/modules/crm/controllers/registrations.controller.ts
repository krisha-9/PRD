import { Controller, Post, Get, Patch, Delete, Body, Param, Query, Req, UseGuards, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { RegistrationsService } from '../services/registrations.service';
import { CreateRegistrationDto } from '../dto/create-registration.dto';
import { UpdateRegistrationDto } from '../dto/update-registration.dto';
import { RegistrationSearchDto } from '../dto/registration-search.dto';
import { Registration } from '../entities/registration.entity';
import { RegistrationStatus } from '../enums/registration-status.enum';
import { JwtAuthGuard } from '../../../core/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../core/auth/guards/permissions.guard';
import { Permissions } from '../../../core/auth/decorators/permissions.decorator';

@ApiTags('Registrations')
@Controller({ path: 'registrations', version: '1' })
@UseGuards(JwtAuthGuard, PermissionsGuard)
@ApiBearerAuth()
export class RegistrationsController {
    constructor(private readonly registrationsService: RegistrationsService) {}

    @Post()
    @Permissions('registrations:create')
    @ApiOperation({ summary: 'Create Registration Record', description: 'Requires registrations:create permission' })
    @ApiResponse({ status: HttpStatus.CREATED, description: 'Registration record created.' })
    async create(@Body() dto: CreateRegistrationDto, @Req() req: Request): Promise<Registration> {
        const userId = (req.user as any)?.sub;
        return this.registrationsService.createRegistration(dto, userId);
    }

    @Get()
    @Permissions('registrations:read')
    @ApiOperation({ summary: 'Search Registrations', description: 'Requires registrations:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Search results returned.' })
    async search(@Query() filters: RegistrationSearchDto): Promise<{ items: Registration[]; total: number }> {
        return this.registrationsService.searchRegistrations(filters);
    }

    @Get(':id')
    @Permissions('registrations:read')
    @ApiOperation({ summary: 'Get Registration Record Details', description: 'Requires registrations:read permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Registration record retrieved.' })
    async getOne(@Param('id') id: string): Promise<Registration> {
        return this.registrationsService.getRegistration(id);
    }

    @Patch(':id')
    @Permissions('registrations:update')
    @ApiOperation({ summary: 'Update Registration Record Details', description: 'Requires registrations:update permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Registration record updated.' })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateRegistrationDto,
        @Req() req: Request
    ): Promise<Registration> {
        const userId = (req.user as any)?.sub;
        return this.registrationsService.updateRegistration(id, dto, userId);
    }

    @Patch(':id/status')
    @Permissions('registrations:transition')
    @ApiOperation({ summary: 'Transition Registration Lifecycle Status', description: 'Requires registrations:transition permission' })
    @ApiResponse({ status: HttpStatus.OK, description: 'Registration status transitioned.' })
    async transitionStatus(
        @Param('id') id: string,
        @Body('status') status: RegistrationStatus,
        @Req() req: Request
    ): Promise<Registration> {
        const userId = (req.user as any)?.sub;
        return this.registrationsService.transitionStatus(id, status, userId);
    }

    @Delete(':id')
    @Permissions('registrations:delete')
    @ApiOperation({ summary: 'Delete Registration Record', description: 'Requires registrations:delete permission. Blocks if possession exists.' })
    @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Registration record deleted.' })
    async delete(@Param('id') id: string, @Req() req: Request): Promise<void> {
        const userId = (req.user as any)?.sub;
        await this.registrationsService.deleteRegistration(id, userId);
    }
}
